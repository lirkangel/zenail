from __future__ import annotations

import re
import sys
from datetime import datetime, time, timedelta, timezone
from decimal import Decimal

from sqlmodel import Session, select

from app.core.security import hash_password
from app.db.sqlmodel import engine
from app.models.appointment import Appointment
from app.models.appointment_procedure import AppointmentProcedure
from app.models.branch import Branch
from app.models.customer import Customer
from app.models.enums import AppointmentStatus, StaffRole
from app.models.master_procedure import MasterProcedure
from app.models.procedure import Procedure
from app.models.staff import Staff
from app.scripts.sample_data import (
    ADMIN_NAME,
    BRANCHES,
    CLIENTS,
    MANAGER_NAMES,
    MASTER_NAMES,
    PROCEDURES,
)
from app.services.customers import normalize_phone, resolve_customer_for_booking


def _is_legacy_staff_name(name: str) -> bool:
    return name == "Admin" or bool(re.fullmatch(r"(Master [AB]\d|Manager (Central|Riverside))", name))


def upgrade_legacy_samples(db: Session) -> None:
    """Turn the first English, dollar-priced samples into the Vietnamese ones, in place.

    Rows that do not carry a sample name are left alone, except that every service
    booked under an old sample name gets the new name and its price in đồng.
    """
    for sample in BRANCHES:
        branch = db.scalar(select(Branch).where(Branch.name == sample.legacy_name))
        if branch:
            branch.name, branch.address = sample.name, sample.address

    staff_names = {"admin@zenail.local": ADMIN_NAME}
    for letter, manager_name, master_names in zip("ab", MANAGER_NAMES, MASTER_NAMES, strict=True):
        staff_names[f"manager.{letter}@zenail.local"] = manager_name
        for i, name in enumerate(master_names, start=1):
            staff_names[f"master.{letter}{i}@zenail.local"] = name
    for email, name in staff_names.items():
        staff = db.scalar(select(Staff).where(Staff.email == email))
        if staff and _is_legacy_staff_name(staff.full_name):
            staff.full_name = name

    by_legacy_name = {sample.legacy_name: sample for sample in PROCEDURES if sample.legacy_name}
    for legacy_name, sample in by_legacy_name.items():
        procedure = db.scalar(select(Procedure).where(Procedure.name == legacy_name))
        if procedure:
            procedure.name = sample.name
            procedure.category = sample.category
            procedure.description = sample.description
            procedure.duration_minutes = sample.duration
            procedure.price = sample.price

    changed_appointments: set[int] = set()
    for snapshot in db.scalars(
        select(AppointmentProcedure).where(AppointmentProcedure.name_snapshot.in_(list(by_legacy_name)))
    ).all():
        sample = by_legacy_name[snapshot.name_snapshot]
        snapshot.name_snapshot = sample.name
        snapshot.price_snapshot = sample.price
        changed_appointments.add(snapshot.appointment_id)
    db.flush()
    for appointment_id in changed_appointments:
        appt = db.get(Appointment, appointment_id)
        appt.price = sum((Decimal(p.price_snapshot) for p in appt.procedures), Decimal("0"))

    for i, client in enumerate(CLIENTS, start=1):
        legacy_name, legacy_phone = f"Client {i}", f"+100000000{i}"
        for customer in db.scalars(
            select(Customer).where(Customer.full_name == legacy_name, Customer.phone == legacy_phone)
        ).all():
            customer.full_name = client.name
            customer.phone = client.phone
            customer.phone_normalized = normalize_phone(client.phone)
        for appt in db.scalars(
            select(Appointment).where(Appointment.client_name == legacy_name, Appointment.client_phone == legacy_phone)
        ).all():
            appt.client_name = client.name
            appt.client_phone = client.phone
    db.flush()


def _ensure_branch(
    db,
    *,
    name: str,
    timezone: str,
    open_time: time,
    close_time: time,
    address: str,
) -> Branch:
    b = db.scalar(select(Branch).where(Branch.name == name))
    if b:
        b.timezone = timezone
        return b
    b = Branch(name=name, timezone=timezone, open_time=open_time, close_time=close_time, address=address)
    db.add(b)
    db.flush()
    return b


def _ensure_staff(
    db,
    *,
    email: str,
    full_name: str,
    role: StaffRole,
    branch_id: int | None,
    password: str,
) -> Staff:
    s = db.scalar(select(Staff).where(Staff.email == email))
    if s:
        return s
    s = Staff(
        email=email,
        full_name=full_name,
        role=role,
        branch_id=branch_id,
        password_hash=hash_password(password),
        is_active=True,
    )
    db.add(s)
    db.flush()
    return s


def _ensure_procedure(
    db,
    *,
    name: str,
    duration: int,
    price: Decimal,
    category: str,
    description: str,
) -> Procedure:
    p = db.scalar(select(Procedure).where(Procedure.name == name))
    if p:
        # Keep what the salon has changed since.
        return p
    p = Procedure(
        name=name,
        duration_minutes=duration,
        price=price,
        category=category,
        description=description,
        is_active=True,
    )
    db.add(p)
    db.flush()
    return p


def _link_master_proc(db, *, master_id: int, procedure_id: int) -> None:
    exists = db.scalar(
        select(MasterProcedure).where(
            MasterProcedure.master_id == master_id,
            MasterProcedure.procedure_id == procedure_id,
        )
    )
    if exists:
        return
    db.add(MasterProcedure(master_id=master_id, procedure_id=procedure_id))


def run(*, update_only: bool = False) -> None:
    """Seed the demo data. With `update_only`, add no staff accounts and no appointments."""
    db = Session(engine)
    try:
        upgrade_legacy_samples(db)
        procs = {
            sample.name: _ensure_procedure(
                db,
                name=sample.name,
                duration=sample.duration,
                price=sample.price,
                category=sample.category,
                description=sample.description,
            )
            for sample in PROCEDURES
        }
        if update_only:
            for master in db.scalars(select(Staff).where(Staff.role == StaffRole.master)).all():
                for procedure in procs.values():
                    _link_master_proc(db, master_id=master.id, procedure_id=procedure.id)
            db.commit()
            print("Sample data updated.")
            return

        branches = [
            _ensure_branch(
                db,
                name=sample.name,
                timezone="Asia/Ho_Chi_Minh",
                open_time=sample.open_time,
                close_time=sample.close_time,
                address=sample.address,
            )
            for sample in BRANCHES
        ]
        _ensure_staff(
            db,
            email="admin@zenail.local",
            full_name=ADMIN_NAME,
            role=StaffRole.admin,
            branch_id=None,
            password="admin123",
        )
        masters: list[list[Staff]] = []
        for letter, branch, manager_name, master_names in zip(
            "ab", branches, MANAGER_NAMES, MASTER_NAMES, strict=True
        ):
            _ensure_staff(
                db,
                email=f"manager.{letter}@zenail.local",
                full_name=manager_name,
                role=StaffRole.manager,
                branch_id=branch.id,
                password="manager123",
            )
            masters.append(
                [
                    _ensure_staff(
                        db,
                        email=f"master.{letter}{i}@zenail.local",
                        full_name=name,
                        role=StaffRole.master,
                        branch_id=branch.id,
                        password="master123",
                    )
                    for i, name in enumerate(master_names, start=1)
                ]
            )
        for master in masters[0] + masters[1]:
            for procedure in procs.values():
                _link_master_proc(db, master_id=master.id, procedure_id=procedure.id)

        now = datetime.now(timezone.utc)
        today = now.date()
        start_base = datetime(today.year, today.month, today.day, 1, 0, tzinfo=timezone.utc)  # 08:00 in Vietnam

        def ensure_appt(
            branch_id: int,
            master_id: int,
            procedure: Procedure,
            i: int,
            status: AppointmentStatus,
        ) -> None:
            start = start_base + timedelta(hours=i * 2)
            end = start + timedelta(minutes=procedure.duration_minutes)
            exists = db.scalar(
                select(Appointment).where(
                    Appointment.master_id == master_id,
                    Appointment.start_time == start,
                    Appointment.procedure_id == procedure.id,
                )
            )
            if exists:
                return
            client = CLIENTS[i - 1]
            customer = resolve_customer_for_booking(
                db,
                full_name=client.name,
                phone=client.phone,
                email=client.email,
            )
            appt = Appointment(
                branch_id=branch_id,
                master_id=master_id,
                procedure_id=procedure.id,
                customer_id=customer.id,
                client_name=client.name,
                client_phone=client.phone,
                client_email=client.email,
                start_time=start,
                end_time=end,
                price=procedure.price,
                status=status,
            )
            db.add(appt)
            db.flush()
            db.add(
                AppointmentProcedure(
                    appointment_id=appt.id,
                    procedure_id=procedure.id,
                    sort_order=0,
                    name_snapshot=procedure.name,
                    duration_minutes_snapshot=procedure.duration_minutes,
                    price_snapshot=procedure.price,
                )
            )

        cut, gel, feet = (
            procs[n] for n in ("Cắt da, sửa form móng tay", "Sơn gel tay", "Sơn gel chân")
        )
        for i, m in enumerate(masters[0], start=1):
            ensure_appt(branches[0].id, m.id, cut, i, AppointmentStatus.scheduled)
            ensure_appt(branches[0].id, m.id, feet, i + 1, AppointmentStatus.completed)
        for i, m in enumerate(masters[1], start=1):
            ensure_appt(branches[1].id, m.id, gel, i, AppointmentStatus.scheduled)

        db.commit()
        print("Seed complete.")
    finally:
        db.close()


if __name__ == "__main__":
    run(update_only="--update-only" in sys.argv[1:])
