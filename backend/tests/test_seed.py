from datetime import datetime, time, timezone
from decimal import Decimal

from sqlmodel import select

from app.core.security import hash_password
from app.models.appointment import Appointment
from app.models.appointment_procedure import AppointmentProcedure
from app.models.branch import Branch
from app.models.customer import Customer
from app.models.enums import AppointmentStatus, StaffRole
from app.models.master_procedure import MasterProcedure
from app.models.procedure import Procedure
from app.models.staff import Staff
from app.scripts import seed
from app.scripts.sample_data import CLIENTS, PROCEDURES


def _use_test_db(db, monkeypatch):
    monkeypatch.setattr(seed, "engine", db.get_bind())


def test_seed_can_run_twice(db_session, monkeypatch):
    _use_test_db(db_session, monkeypatch)
    seed.run()
    counts = [len(db_session.scalars(select(m)).all()) for m in (Branch, Staff, Procedure, Appointment)]
    seed.run()
    assert counts == [len(db_session.scalars(select(m)).all()) for m in (Branch, Staff, Procedure, Appointment)]
    assert counts[:3] == [2, 9, len(PROCEDURES)]


def test_update_only_converts_old_samples_in_place(db_session, monkeypatch):
    _use_test_db(db_session, monkeypatch)
    db = db_session
    branch = Branch(
        name="Zenail Central", address="1 Main Street", timezone="Asia/Ho_Chi_Minh",
        open_time=time(9), close_time=time(20),
    )
    db.add(branch)
    db.flush()
    sample_master, own_master = (
        Staff(full_name=name, email=email, role=StaffRole.master, branch_id=branch.id,
              password_hash=hash_password("x"), is_active=True)
        for name, email in (("Master A1", "master.a1@zenail.local"), ("Real Person", "master.a2@zenail.local"))
    )
    old = Procedure(name="Manicure (Gel)", duration_minutes=75, price=Decimal("35"), category="Hands", is_active=True)
    db.add_all([sample_master, own_master, old])
    db.flush()
    for name, phone in (("Client 1", "+1000000001"), ("Real Guest", "555")):
        customer = Customer(full_name=name, phone=phone, phone_normalized=phone.strip("+"))
        db.add(customer)
        db.flush()
        appt = Appointment(
            branch_id=branch.id, master_id=sample_master.id, procedure_id=old.id, customer_id=customer.id,
            client_name=name, client_phone=phone, price=Decimal("35"), status=AppointmentStatus.scheduled,
            start_time=datetime(2030, 1, 1, 3, tzinfo=timezone.utc),
            end_time=datetime(2030, 1, 1, 4, 15, tzinfo=timezone.utc),
        )
        db.add(appt)
        db.flush()
        db.add(AppointmentProcedure(
            appointment_id=appt.id, procedure_id=old.id, sort_order=0, name_snapshot=old.name,
            duration_minutes_snapshot=75, price_snapshot=Decimal("35"),
        ))
    db.commit()
    old_id = old.id

    seed.run(update_only=True)
    db.expire_all()

    assert [b.name for b in db.scalars(select(Branch)).all()] == ["Zenail Nguyễn Trãi"]
    assert {s.full_name for s in db.scalars(select(Staff)).all()} == {"Nguyễn Mai Linh", "Real Person"}
    gel = db.get(Procedure, old_id)
    assert (gel.name, gel.price) == ("Sơn gel tay", Decimal("120000"))
    assert len(db.scalars(select(Procedure)).all()) == len(PROCEDURES)
    assert len(db.scalars(select(MasterProcedure)).all()) == 2 * len(PROCEDURES)
    appts = db.scalars(select(Appointment).order_by(Appointment.id)).all()
    assert [a.client_name for a in appts] == [CLIENTS[0].name, "Real Guest"]
    assert [a.price for a in appts] == [Decimal("120000")] * 2
    assert [c.phone for c in db.scalars(select(Customer).order_by(Customer.id)).all()] == [CLIENTS[0].phone, "555"]

    # A price the salon sets afterwards survives another run.
    gel.price = Decimal("130000")
    db.commit()
    seed.run(update_only=True)
    db.expire_all()
    assert db.get(Procedure, old_id).price == Decimal("130000")
