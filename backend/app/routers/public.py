from datetime import date, datetime, timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlmodel import Session, select

from app.db.sqlmodel import get_db
from app.models.appointment import Appointment
from app.models.appointment_procedure import AppointmentProcedure
from app.models.branch import Branch
from app.models.branch_non_working_day import BranchNonWorkingDay
from app.models.enums import AppointmentStatus, StaffRole
from app.models.master_procedure import MasterProcedure
from app.models.procedure import Procedure
from app.models.staff import Staff
from app.schemas.public import (
    AppointmentCreate,
    AppointmentOut,
    AppointmentProcedureOut,
    AvailabilityOut,
    BranchAvailabilityOut,
    BranchOut,
    MasterOut,
    ProcedureOut,
)
from app.services.appointment_out import appointment_to_out
from app.services.booking import (
    UTC,
    appointment_start_end,
    branch_day_bounds,
    ensure_branch_day_not_past,
    ensure_no_conflict,
    get_branch_timezone,
    iter_branch_late_slots,
    iter_branch_slots,
    normalize_to_utc,
)
from app.services.customers import resolve_customer_for_booking
from app.core.config import settings

router = APIRouter(tags=["public"])


def _parse_procedure_ids(
    *,
    procedure_id: int | None = None,
    procedure_ids: str | list[int] | None = None,
) -> list[int]:
    ids: list[int] = []
    if isinstance(procedure_ids, str) and procedure_ids.strip():
        ids.extend(int(part) for part in procedure_ids.split(",") if part.strip())
    elif isinstance(procedure_ids, list):
        ids.extend(procedure_ids)
    if procedure_id is not None:
        ids.append(procedure_id)

    deduped: list[int] = []
    for value in ids:
        if value not in deduped:
            deduped.append(value)
    if not deduped:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="At least one procedure is required")
    return deduped


def _load_master_procedures(db: Session, *, master_id: int, procedure_ids: list[int]) -> list[Procedure]:
    procs = db.scalars(
        select(Procedure)
        .join(MasterProcedure, MasterProcedure.procedure_id == Procedure.id)
        .where(
            MasterProcedure.master_id == master_id,
            Procedure.id.in_(procedure_ids),
            Procedure.is_active.is_(True),
        )
    ).all()
    by_id = {p.id: p for p in procs}
    missing = [pid for pid in procedure_ids if pid not in by_id]
    if missing:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Procedure not available")
    return [by_id[pid] for pid in procedure_ids]


def _load_procedures(db: Session, procedure_ids: list[int]) -> list[Procedure]:
    procs = db.scalars(select(Procedure).where(Procedure.id.in_(procedure_ids), Procedure.is_active.is_(True))).all()
    if len(procs) != len(procedure_ids):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Procedure not available")
    return list(procs)


def _parse_day(value: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Invalid date")


def _open_slots(
    db: Session, *, branch: Branch, day: date, procs: list[Procedure], master_ids: list[int]
) -> tuple[list[datetime], list[datetime]]:
    """Start times still ahead at which at least one of the masters is free.

    The second list holds the times where the visit would run past closing.
    """
    closed = db.scalar(
        select(BranchNonWorkingDay).where(
            BranchNonWorkingDay.branch_id == branch.id,
            BranchNonWorkingDay.day == day,
        )
    )
    if closed or not master_ids:
        return [], []

    day_start, day_end = branch_day_bounds(branch, day=day)
    busy: dict[int, list[tuple[datetime, datetime]]] = {master_id: [] for master_id in master_ids}
    for appt in db.scalars(
        select(Appointment).where(
            Appointment.master_id.in_(master_ids),
            Appointment.status != AppointmentStatus.canceled,
            Appointment.start_time < day_end,
            Appointment.end_time > day_start,
        )
    ).all():
        busy[appt.master_id].append(
            (
                normalize_to_utc(appt.start_time, field_name="start_time"),
                normalize_to_utc(appt.end_time, field_name="end_time"),
            )
        )

    now = datetime.now(UTC)
    total_minutes = sum(p.duration_minutes for p in procs)

    def is_open(slot: datetime) -> bool:
        start = slot.astimezone(UTC)
        end = start + timedelta(minutes=total_minutes)
        return start >= now and any(
            all(busy_start >= end or busy_end <= start for busy_start, busy_end in appointments)
            for appointments in busy.values()
        )

    slots = iter_branch_slots(branch=branch, day=day, duration_minutes=total_minutes)
    late_slots = iter_branch_late_slots(
        branch=branch,
        day=day,
        duration_minutes=total_minutes,
        min_minutes_before_close=min(p.duration_minutes for p in procs),
    )
    return [s for s in slots if is_open(s)], [s for s in late_slots if is_open(s)]


_appointment_out = appointment_to_out


@router.get("/branches", response_model=list[BranchOut])
def list_branches(db: Session = Depends(get_db)) -> list[BranchOut]:
    branches = db.scalars(select(Branch).order_by(Branch.name)).all()
    return [
        BranchOut(
            id=b.id,
            name=b.name,
            address=b.address,
            phone=b.phone,
            timezone=b.timezone,
            open_time=b.open_time,
            close_time=b.close_time,
            currency_code=settings.currency_code,
        )
        for b in branches
    ]


def _branch_masters_query(branch_id: int, *, procedure_ids: list[int]):
    """Active masters of the branch who offer every one of the procedures."""
    query = select(Staff).where(
        Staff.branch_id == branch_id,
        Staff.role == StaffRole.master,
        Staff.is_active.is_(True),
    )
    for procedure_id in procedure_ids:
        query = query.where(
            Staff.id.in_(
                select(MasterProcedure.master_id)
                .join(Procedure, Procedure.id == MasterProcedure.procedure_id)
                .where(Procedure.id == procedure_id, Procedure.is_active.is_(True))
            )
        )
    return query


@router.get("/branches/{branch_id}/masters", response_model=list[MasterOut])
def list_masters(
    branch_id: int,
    procedure_ids: str | None = Query(None),
    start_time: datetime | None = Query(None),
    db: Session = Depends(get_db),
) -> list[MasterOut]:
    """Masters of the branch: those who offer the procedures and are free at the start time, where given."""
    selected_ids = _parse_procedure_ids(procedure_ids=procedure_ids) if procedure_ids or start_time else []
    query = _branch_masters_query(branch_id, procedure_ids=selected_ids)
    if start_time:
        start = normalize_to_utc(start_time, field_name="start_time")
        end = start + timedelta(minutes=sum(p.duration_minutes for p in _load_procedures(db, selected_ids)))
        query = query.where(
            Staff.id.not_in(
                select(Appointment.master_id).where(
                    Appointment.status != AppointmentStatus.canceled,
                    Appointment.start_time < end,
                    Appointment.end_time > start,
                )
            )
        )
    masters = db.scalars(query.order_by(Staff.full_name)).all()
    return [MasterOut(id=m.id, full_name=m.full_name) for m in masters]


def _procedure_out(p: Procedure) -> ProcedureOut:
    return ProcedureOut(
        id=p.id,
        name=p.name,
        description=p.description,
        category=p.category,
        duration_minutes=p.duration_minutes,
        price=p.price,
    )


@router.get("/branches/{branch_id}/procedures", response_model=list[ProcedureOut])
def list_branch_procedures(branch_id: int, db: Session = Depends(get_db)) -> list[ProcedureOut]:
    """Procedures that at least one active master of the branch offers."""
    offered = (
        select(MasterProcedure.procedure_id)
        .join(Staff, Staff.id == MasterProcedure.master_id)
        .where(
            Staff.branch_id == branch_id,
            Staff.role == StaffRole.master,
            Staff.is_active.is_(True),
        )
    )
    procs = db.scalars(
        select(Procedure)
        .where(Procedure.id.in_(offered), Procedure.is_active.is_(True))
        .order_by(Procedure.name)
    ).all()
    return [_procedure_out(p) for p in procs]


@router.get("/masters/{master_id}/procedures", response_model=list[ProcedureOut])
def list_master_procedures(master_id: int, db: Session = Depends(get_db)) -> list[ProcedureOut]:
    procs = db.scalars(
        select(Procedure)
        .join(MasterProcedure, MasterProcedure.procedure_id == Procedure.id)
        .where(
            MasterProcedure.master_id == master_id,
            Procedure.is_active.is_(True),
        )
        .order_by(Procedure.name)
    ).all()
    return [_procedure_out(p) for p in procs]


@router.get("/availability", response_model=AvailabilityOut)
def availability(
    master_id: int = Query(...),
    procedure_id: int | None = Query(None),
    procedure_ids: str | None = Query(None),
    date_str: str = Query(..., alias="date"),
    db: Session = Depends(get_db),
) -> AvailabilityOut:
    day = _parse_day(date_str)
    master = db.scalar(select(Staff).where(Staff.id == master_id, Staff.role == StaffRole.master))
    if not master or not master.branch_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Master not found")

    branch = db.get(Branch, master.branch_id)
    if not branch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")
    ensure_branch_day_not_past(branch, day=day)

    selected_ids = _parse_procedure_ids(procedure_id=procedure_id, procedure_ids=procedure_ids)
    procs = _load_master_procedures(db, master_id=master_id, procedure_ids=selected_ids)
    slots, late_slots = _open_slots(db, branch=branch, day=day, procs=procs, master_ids=[master_id])
    return AvailabilityOut(
        master_id=master_id,
        procedure_id=selected_ids[0],
        procedure_ids=selected_ids,
        date=date_str,
        branch_timezone=branch.timezone,
        total_duration_minutes=sum(p.duration_minutes for p in procs),
        total_price=sum((Decimal(p.price) for p in procs), Decimal("0")),
        slots=slots,
        late_slots=late_slots,
        close_time=branch.close_time,
    )


@router.get("/branches/{branch_id}/availability", response_model=BranchAvailabilityOut)
def branch_availability(
    branch_id: int,
    procedure_ids: str = Query(...),
    date_str: str = Query(..., alias="date"),
    db: Session = Depends(get_db),
) -> BranchAvailabilityOut:
    """Times at which at least one master who offers all the procedures is free."""
    day = _parse_day(date_str)
    branch = db.get(Branch, branch_id)
    if not branch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")
    ensure_branch_day_not_past(branch, day=day)

    selected_ids = _parse_procedure_ids(procedure_ids=procedure_ids)
    procs = _load_procedures(db, selected_ids)
    master_ids = [m.id for m in db.scalars(_branch_masters_query(branch_id, procedure_ids=selected_ids)).all()]
    slots, late_slots = _open_slots(db, branch=branch, day=day, procs=procs, master_ids=master_ids)
    return BranchAvailabilityOut(
        has_master=bool(master_ids),
        total_duration_minutes=sum(p.duration_minutes for p in procs),
        total_price=sum((Decimal(p.price) for p in procs), Decimal("0")),
        slots=slots,
        late_slots=late_slots,
        close_time=branch.close_time,
    )


@router.post("/appointments", response_model=AppointmentOut, status_code=status.HTTP_201_CREATED)
def create_appointment(payload: AppointmentCreate, db: Session = Depends(get_db)) -> AppointmentOut:
    master = db.scalar(
        select(Staff).where(
            Staff.id == payload.master_id,
            Staff.role == StaffRole.master,
            Staff.is_active.is_(True),
        )
    )
    if not master or not master.branch_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Master not found")
    if master.branch_id != payload.branch_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Master not in branch")

    branch = db.get(Branch, payload.branch_id)
    if not branch:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Branch not found")

    selected_ids = _parse_procedure_ids(procedure_id=payload.procedure_id, procedure_ids=payload.procedure_ids)
    procs = _load_master_procedures(db, master_id=payload.master_id, procedure_ids=selected_ids)
    total_duration = sum(p.duration_minutes for p in procs)
    total_price = sum((Decimal(p.price) for p in procs), Decimal("0"))

    start, end = appointment_start_end(
        branch=branch,
        start_value=payload.start_time,
        duration_minutes=total_duration,
        min_minutes_before_close=min(p.duration_minutes for p in procs) if payload.allow_late_finish else None,
    )

    closed = db.scalar(
        select(BranchNonWorkingDay).where(
            BranchNonWorkingDay.branch_id == branch.id,
            BranchNonWorkingDay.day == start.astimezone(get_branch_timezone(branch)).date(),
        )
    )
    if closed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Branch is closed on this day")

    ensure_no_conflict(db, master_id=payload.master_id, start_utc=start, end_utc=end)
    customer = resolve_customer_for_booking(
        db,
        full_name=payload.client_name,
        phone=payload.client_phone,
        email=str(payload.client_email) if payload.client_email else None,
    )

    appt = Appointment(
        branch_id=payload.branch_id,
        master_id=payload.master_id,
        procedure_id=selected_ids[0],
        customer_id=customer.id,
        client_name=payload.client_name,
        client_phone=payload.client_phone,
        client_email=payload.client_email,
        start_time=start,
        end_time=end,
        price=total_price,
        status=AppointmentStatus.scheduled,
    )
    db.add(appt)
    db.flush()
    for idx, proc in enumerate(procs):
        db.add(
            AppointmentProcedure(
                appointment_id=appt.id,
                procedure_id=proc.id,
                sort_order=idx,
                name_snapshot=proc.name,
                duration_minutes_snapshot=proc.duration_minutes,
                price_snapshot=Decimal(proc.price),
            )
        )
    db.commit()
    db.refresh(appt)

    return _appointment_out(appt)

@router.get("/appointments/by-reference/{booking_reference}", response_model=AppointmentOut)
def get_public_appointment(
    booking_reference: str,
    db: Session = Depends(get_db),
) -> AppointmentOut:
    appt = db.scalar(select(Appointment).where(Appointment.booking_reference == booking_reference))
    if not appt:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Appointment not found")
    return _appointment_out(appt)
