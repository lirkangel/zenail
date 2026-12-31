from datetime import date, datetime, time, timezone
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import select

from app.core.security import hash_password
from app.models.appointment import Appointment
from app.models.branch import Branch
from app.models.enums import AppointmentStatus, StaffRole
from app.models.master_procedure import MasterProcedure
from app.models.procedure import Procedure
from app.models.staff import Staff


def seed_min(db):
    branch = Branch(name="B1", timezone="Asia/Ho_Chi_Minh", open_time=time(9, 0), close_time=time(20, 0))
    db.add(branch)
    db.flush()
    master = Staff(
        full_name="M1",
        email="m1@example.com",
        role=StaffRole.master,
        branch_id=branch.id,
        password_hash=hash_password("x"),
        is_active=True,
    )
    db.add(master)
    db.flush()
    proc = Procedure(
        name="P1",
        duration_minutes=60,
        price=Decimal("10.00"),
        description="Classic nail care",
        category="Hands",
        is_active=True,
    )
    proc2 = Procedure(
        name="P2",
        duration_minutes=30,
        price=Decimal("5.00"),
        description="Nail art detail",
        category="Add-ons",
        is_active=True,
    )
    db.add_all([proc, proc2])
    db.flush()
    db.add(MasterProcedure(master_id=master.id, procedure_id=proc.id))
    db.add(MasterProcedure(master_id=master.id, procedure_id=proc2.id))
    db.commit()
    return branch, master, proc


def test_booking_conflict_returns_409(client, db_session):
    branch, master, proc = seed_min(db_session)

    start = datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc)
    client.post(
        "/api/appointments",
        json={
            "branch_id": branch.id,
            "master_id": master.id,
            "procedure_id": proc.id,
            "client_name": "A",
            "client_phone": "1",
            "start_time": start.isoformat(),
        },
    ).raise_for_status()

    r2 = client.post(
        "/api/appointments",
        json={
            "branch_id": branch.id,
            "master_id": master.id,
            "procedure_id": proc.id,
            "client_name": "B",
            "client_phone": "2",
            "start_time": start.isoformat(),
        },
    )
    assert r2.status_code == 409


def test_multi_procedure_booking_sums_duration_and_price_and_can_be_looked_up(client, db_session):
    branch, master, proc = seed_min(db_session)
    proc2 = db_session.scalar(select(Procedure).where(Procedure.name == "P2"))

    start = datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc)
    r = client.post(
        "/api/appointments",
        json={
            "branch_id": branch.id,
            "master_id": master.id,
            "procedure_ids": [proc.id, proc2.id],
            "client_name": "A",
            "client_phone": "555",
            "start_time": start.isoformat(),
        },
    )
    r.raise_for_status()
    data = r.json()
    assert data["price"] == "15.00"
    assert data["end_time"].startswith("2030-01-01T11:30:00")
    assert [p["id"] for p in data["procedures"]] == [proc.id, proc2.id]
    assert data["booking_reference"]

    lookup = client.get(f"/api/appointments/by-reference/{data['booking_reference']}")
    lookup.raise_for_status()
    assert lookup.json()["status"] == "scheduled"


def test_public_booking_rejects_past_dates(client, db_session):
    branch, master, proc = seed_min(db_session)

    r = client.get(f"/api/availability?master_id={master.id}&procedure_ids={proc.id}&date=2000-01-01")
    assert r.status_code == 422

    r = client.post(
        "/api/appointments",
        json={
            "branch_id": branch.id,
            "master_id": master.id,
            "procedure_ids": [proc.id],
            "client_name": "A",
            "client_phone": "555",
            "start_time": datetime(2000, 1, 1, 10, 0, tzinfo=timezone.utc).isoformat(),
        },
    )
    assert r.status_code == 422


def test_branch_non_working_day_blocks_availability(client, db_session):
    branch, master, proc = seed_min(db_session)
    admin = Staff(
        full_name="Admin",
        email="admin@example.com",
        role=StaffRole.admin,
        branch_id=None,
        password_hash=hash_password("admin123"),
        is_active=True,
    )
    db_session.add(admin)
    db_session.commit()
    token = client.post("/api/auth/login", json={"email": admin.email, "password": "admin123"}).json()[
        "access_token"
    ]
    day = "2030-01-02"

    r = client.post(
        f"/api/admin/branches/{branch.id}/non-working-days",
        json={"day": day, "reason": "Holiday"},
        headers={"Authorization": f"Bearer {token}"},
    )
    r.raise_for_status()

    r = client.get(f"/api/availability?master_id={master.id}&procedure_ids={proc.id}&date={day}")
    r.raise_for_status()
    assert r.json()["branch_timezone"] == "Asia/Ho_Chi_Minh"
    assert r.json()["slots"] == []


def test_availability_slots_are_returned_in_branch_timezone(client, db_session):
    branch, master, proc = seed_min(db_session)

    r = client.get(f"/api/availability?master_id={master.id}&procedure_ids={proc.id}&date=2030-01-01")
    r.raise_for_status()

    data = r.json()
    assert data["branch_timezone"] == "Asia/Ho_Chi_Minh"
    assert data["slots"][0].endswith("+07:00")


def test_seed_style_local_demo_email_can_login_and_load_me(client, db_session):
    staff = Staff(
        full_name="Demo Admin",
        email="admin@zenail.local",
        role=StaffRole.admin,
        branch_id=None,
        password_hash=hash_password("admin123"),
        is_active=True,
    )
    db_session.add(staff)
    db_session.commit()

    r = client.post("/api/auth/login", json={"email": staff.email, "password": "admin123"})
    r.raise_for_status()
    token = r.json()["access_token"]

    me = client.get("/api/me", headers={"Authorization": f"Bearer {token}"})
    me.raise_for_status()
    assert me.json()["email"] == "admin@zenail.local"


def test_revenue_sums_completed_only(client, db_session):
    branch, master, proc = seed_min(db_session)
    day = date(2030, 1, 1)

    a1 = Appointment(
        branch_id=branch.id,
        master_id=master.id,
        procedure_id=proc.id,
        client_name="A",
        client_phone="1",
        start_time=datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc),
        end_time=datetime(2030, 1, 1, 11, 0, tzinfo=timezone.utc),
        price=Decimal("10.00"),
        status=AppointmentStatus.completed,
    )
    a2 = Appointment(
        branch_id=branch.id,
        master_id=master.id,
        procedure_id=proc.id,
        client_name="B",
        client_phone="2",
        start_time=datetime(2030, 1, 1, 12, 0, tzinfo=timezone.utc),
        end_time=datetime(2030, 1, 1, 13, 0, tzinfo=timezone.utc),
        price=Decimal("10.00"),
        status=AppointmentStatus.canceled,
    )
    db_session.add_all([a1, a2])
    db_session.commit()

    manager = Staff(
        full_name="Mgr",
        email="mgr@example.com",
        role=StaffRole.manager,
        branch_id=branch.id,
        password_hash=hash_password("manager123"),
        is_active=True,
    )
    db_session.add(manager)
    db_session.commit()

    # login to get token
    token = client.post("/api/auth/login", json={"email": manager.email, "password": "manager123"}).json()[
        "access_token"
    ]
    r = client.get(
        f"/api/manager/revenue?from={day.isoformat()}&to={day.isoformat()}",
        headers={"Authorization": f"Bearer {token}"},
    )
    r.raise_for_status()
    assert r.json()["total"] == "10.00"


def test_manager_approves_reschedule_updates_appointment(client, db_session):
    branch, master, proc = seed_min(db_session)
    branch_tz = ZoneInfo(branch.timezone)
    manager = Staff(
        full_name="Mgr",
        email="mgr2@example.com",
        role=StaffRole.manager,
        branch_id=branch.id,
        password_hash=hash_password("manager123"),
        is_active=True,
    )
    db_session.add(manager)
    db_session.flush()

    appt = Appointment(
        branch_id=branch.id,
        master_id=master.id,
        procedure_id=proc.id,
        client_name="A",
        client_phone="1",
        start_time=datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc),
        end_time=datetime(2030, 1, 1, 11, 0, tzinfo=timezone.utc),
        price=Decimal("10.00"),
        status=AppointmentStatus.scheduled,
    )
    db_session.add(appt)
    db_session.commit()

    # master requests reschedule (direct insert)
    from app.models.reschedule_request import RescheduleRequest
    from app.models.enums import RescheduleRequestStatus

    req = RescheduleRequest(
        appointment_id=appt.id,
        master_id=master.id,
        proposed_start_time=datetime(2030, 1, 1, 7, 0, tzinfo=timezone.utc),
        status=RescheduleRequestStatus.pending,
    )
    db_session.add(req)
    db_session.commit()

    token = client.post("/api/auth/login", json={"email": manager.email, "password": "manager123"}).json()[
        "access_token"
    ]
    r = client.patch(
        f"/api/manager/reschedule-requests/{req.id}",
        json={"status": "approved"},
        headers={"Authorization": f"Bearer {token}"},
    )
    r.raise_for_status()

    updated = db_session.scalar(select(Appointment).where(Appointment.id == appt.id))
    assert updated is not None
    assert updated.start_time.replace(tzinfo=timezone.utc).astimezone(branch_tz).hour == 14


def test_manager_can_see_and_reassign_appointment_master(client, db_session):
    branch, master, proc = seed_min(db_session)
    other_master = Staff(
        full_name="M2",
        email="m2@example.com",
        role=StaffRole.master,
        branch_id=branch.id,
        password_hash=hash_password("x"),
        is_active=True,
    )
    manager = Staff(
        full_name="Mgr",
        email="mgr3@example.com",
        role=StaffRole.manager,
        branch_id=branch.id,
        password_hash=hash_password("manager123"),
        is_active=True,
    )
    db_session.add_all([other_master, manager])
    db_session.flush()
    db_session.add(MasterProcedure(master_id=other_master.id, procedure_id=proc.id))

    appt = Appointment(
        branch_id=branch.id,
        master_id=master.id,
        procedure_id=proc.id,
        client_name="A",
        client_phone="1",
        start_time=datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc),
        end_time=datetime(2030, 1, 1, 11, 0, tzinfo=timezone.utc),
        price=Decimal("10.00"),
        status=AppointmentStatus.scheduled,
    )
    db_session.add(appt)
    db_session.commit()

    token = client.post("/api/auth/login", json={"email": manager.email, "password": "manager123"}).json()[
        "access_token"
    ]
    listed = client.get(
        "/api/manager/appointments?date=2030-01-01",
        headers={"Authorization": f"Bearer {token}"},
    )
    listed.raise_for_status()
    assert listed.json()[0]["master_name"] == "M1"

    reassigned = client.patch(
        f"/api/manager/appointments/{appt.id}",
        json={"master_id": other_master.id},
        headers={"Authorization": f"Bearer {token}"},
    )
    reassigned.raise_for_status()
    data = reassigned.json()
    assert data["master_id"] == other_master.id
    assert data["master_name"] == "M2"


def test_admin_cancel_ignores_conflicting_start_time_payload(client, db_session):
    branch, master, proc = seed_min(db_session)
    admin = Staff(
        full_name="Admin",
        email="admin-cancel@example.com",
        role=StaffRole.admin,
        branch_id=None,
        password_hash=hash_password("admin123"),
        is_active=True,
    )
    db_session.add(admin)
    db_session.flush()

    appt = Appointment(
        branch_id=branch.id,
        master_id=master.id,
        procedure_id=proc.id,
        client_name="A",
        client_phone="1",
        start_time=datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc),
        end_time=datetime(2030, 1, 1, 11, 0, tzinfo=timezone.utc),
        price=Decimal("10.00"),
        status=AppointmentStatus.scheduled,
    )
    conflicting = Appointment(
        branch_id=branch.id,
        master_id=master.id,
        procedure_id=proc.id,
        client_name="B",
        client_phone="2",
        start_time=datetime(2030, 1, 1, 12, 0, tzinfo=timezone.utc),
        end_time=datetime(2030, 1, 1, 13, 0, tzinfo=timezone.utc),
        price=Decimal("10.00"),
        status=AppointmentStatus.scheduled,
    )
    db_session.add_all([appt, conflicting])
    db_session.commit()

    token = client.post("/api/auth/login", json={"email": admin.email, "password": "admin123"}).json()[
        "access_token"
    ]
    response = client.patch(
        f"/api/admin/appointments/{appt.id}",
        json={"status": "canceled", "start_time": conflicting.start_time.isoformat()},
        headers={"Authorization": f"Bearer {token}"},
    )
    response.raise_for_status()
    assert response.json()["status"] == "canceled"

    updated = db_session.get(Appointment, appt.id)
    assert updated is not None
    assert updated.status == AppointmentStatus.canceled


def test_manager_cancel_ignores_conflicting_master_reassign_payload(client, db_session):
    branch, master, proc = seed_min(db_session)
    foreign_branch = Branch(name="B2", timezone="Asia/Ho_Chi_Minh", open_time=time(9, 0), close_time=time(20, 0))
    db_session.add(foreign_branch)
    db_session.flush()

    manager = Staff(
        full_name="Mgr",
        email="mgr-cancel@example.com",
        role=StaffRole.manager,
        branch_id=branch.id,
        password_hash=hash_password("manager123"),
        is_active=True,
    )
    foreign_master = Staff(
        full_name="Foreign Master",
        email="foreign-master@example.com",
        role=StaffRole.master,
        branch_id=foreign_branch.id,
        password_hash=hash_password("x"),
        is_active=True,
    )
    appt = Appointment(
        branch_id=branch.id,
        master_id=master.id,
        procedure_id=proc.id,
        client_name="A",
        client_phone="1",
        start_time=datetime(2030, 1, 1, 10, 0, tzinfo=timezone.utc),
        end_time=datetime(2030, 1, 1, 11, 0, tzinfo=timezone.utc),
        price=Decimal("10.00"),
        status=AppointmentStatus.scheduled,
    )
    db_session.add_all([manager, foreign_master, appt])
    db_session.commit()

    token = client.post("/api/auth/login", json={"email": manager.email, "password": "manager123"}).json()[
        "access_token"
    ]
    response = client.patch(
        f"/api/manager/appointments/{appt.id}",
        json={"status": "canceled", "master_id": foreign_master.id},
        headers={"Authorization": f"Bearer {token}"},
    )
    response.raise_for_status()
    assert response.json()["status"] == "canceled"

    updated = db_session.get(Appointment, appt.id)
    assert updated is not None
    assert updated.status == AppointmentStatus.canceled
    assert updated.master_id == master.id


def test_manager_cannot_reassign_master_across_branches(client, db_session):
    branch, _, _ = seed_min(db_session)
    other_branch = Branch(name="B2", timezone="Asia/Ho_Chi_Minh", open_time=time(9, 0), close_time=time(20, 0))
    db_session.add(other_branch)
    db_session.flush()
    manager = Staff(
        full_name="Mgr",
        email="mgr4@example.com",
        role=StaffRole.manager,
        branch_id=branch.id,
        password_hash=hash_password("manager123"),
        is_active=True,
    )
    foreign_master = Staff(
        full_name="Foreign Master",
        email="foreign@example.com",
        role=StaffRole.master,
        branch_id=other_branch.id,
        password_hash=hash_password("x"),
        is_active=True,
    )
    db_session.add_all([manager, foreign_master])
    db_session.commit()

    token = client.post("/api/auth/login", json={"email": manager.email, "password": "manager123"}).json()[
        "access_token"
    ]
    r = client.patch(
        f"/api/manager/masters/{foreign_master.id}",
        json={"branch_id": branch.id},
        headers={"Authorization": f"Bearer {token}"},
    )
    assert r.status_code == 404


def _late_booking(branch, master, procedure_ids, start, **extra):
    return {
        "branch_id": branch.id,
        "master_id": master.id,
        "procedure_ids": procedure_ids,
        "client_name": "Late",
        "client_phone": "777",
        "start_time": start,
        **extra,
    }


def test_availability_lists_times_that_run_past_closing_separately(client, db_session):
    branch, master, proc = seed_min(db_session)
    proc2 = db_session.scalar(select(Procedure).where(Procedure.name == "P2"))
    url = f"/api/availability?master_id={master.id}&date=2030-01-01&procedure_ids="

    # 60 + 30 minutes, closing at 20:00: on time until 18:30, the 30 minute one fits until 19:30.
    both = client.get(f"{url}{proc.id},{proc2.id}").json()
    assert both["close_time"] == "20:00:00"
    assert both["slots"][-1] == "2030-01-01T18:30:00+07:00"
    assert [s[11:16] for s in both["late_slots"]] == ["18:45", "19:00", "19:15", "19:30"]

    # A single procedure either fits or does not.
    single = client.get(f"{url}{proc.id}").json()
    assert single["slots"][-1] == "2030-01-01T19:00:00+07:00"
    assert single["late_slots"] == []


def test_booking_past_closing_needs_acceptance_and_one_procedure_to_fit(client, db_session):
    branch, master, proc = seed_min(db_session)
    proc2 = db_session.scalar(select(Procedure).where(Procedure.name == "P2"))
    ids = [proc.id, proc2.id]
    late, too_late = "2030-01-01T19:30:00+07:00", "2030-01-01T19:45:00+07:00"

    assert client.post("/api/appointments", json=_late_booking(branch, master, ids, late)).status_code == 400
    assert (
        client.post(
            "/api/appointments", json=_late_booking(branch, master, ids, too_late, allow_late_finish=True)
        ).status_code
        == 400
    )
    r = client.post("/api/appointments", json=_late_booking(branch, master, ids, late, allow_late_finish=True))
    assert r.status_code == 201
    # 21:00 in the branch: staff see the real end, past closing.
    assert r.json()["end_time"].startswith("2030-01-01T14:00:00")


def test_manager_can_reassign_a_visit_that_runs_past_closing(client, db_session):
    branch, master, proc = seed_min(db_session)
    proc2 = db_session.scalar(select(Procedure).where(Procedure.name == "P2"))
    other = Staff(
        full_name="M2", email="late-m2@example.com", role=StaffRole.master, branch_id=branch.id,
        password_hash=hash_password("x"), is_active=True,
    )
    manager = Staff(
        full_name="Mgr", email="late-mgr@example.com", role=StaffRole.manager, branch_id=branch.id,
        password_hash=hash_password("manager123"), is_active=True,
    )
    db_session.add_all([other, manager])
    db_session.flush()
    db_session.add_all([MasterProcedure(master_id=other.id, procedure_id=p.id) for p in (proc, proc2)])
    db_session.commit()

    start = "2030-01-01T19:30:00+07:00"
    appt = client.post(
        "/api/appointments",
        json=_late_booking(branch, master, [proc.id, proc2.id], start, allow_late_finish=True),
    ).json()
    token = client.post("/api/auth/login", json={"email": manager.email, "password": "manager123"}).json()[
        "access_token"
    ]
    headers = {"Authorization": f"Bearer {token}"}
    url = f"/api/manager/appointments/{appt['id']}"

    r = client.patch(url, json={"start_time": start, "master_id": other.id}, headers=headers)
    assert r.status_code == 200
    assert r.json()["master_id"] == other.id
    # Moving it to another time that runs over is still refused.
    r = client.patch(url, json={"start_time": "2030-01-01T19:15:00+07:00"}, headers=headers)
    assert r.status_code == 400


def test_guest_chooses_procedures_before_master(client, db_session):
    branch, master, proc = seed_min(db_session)
    proc2 = db_session.scalar(select(Procedure).where(Procedure.name == "P2"))
    unoffered = Procedure(name="P3", duration_minutes=30, price=Decimal("5.00"), is_active=True)
    retired = Procedure(name="P4", duration_minutes=30, price=Decimal("5.00"), is_active=False)
    other_branch = Branch(name="B2", timezone="Asia/Ho_Chi_Minh", open_time=time(9, 0), close_time=time(20, 0))
    db_session.add_all([unoffered, retired, other_branch])
    db_session.flush()

    def add_master(name, branch_id, procedures, is_active=True):
        staff = Staff(
            full_name=name,
            email=f"{name.lower()}@example.com",
            role=StaffRole.master,
            branch_id=branch_id,
            password_hash=hash_password("x"),
            is_active=is_active,
        )
        db_session.add(staff)
        db_session.flush()
        db_session.add_all(MasterProcedure(master_id=staff.id, procedure_id=p.id) for p in procedures)

    add_master("M2", branch.id, [proc, retired])
    add_master("Gone", branch.id, [proc, proc2, unoffered], is_active=False)
    add_master("Elsewhere", other_branch.id, [proc, proc2, unoffered])
    db_session.commit()

    offered = client.get(f"/api/branches/{branch.id}/procedures")
    assert [p["name"] for p in offered.json()] == ["P1", "P2"]

    def masters(query=""):
        r = client.get(f"/api/branches/{branch.id}/masters{query}")
        assert r.status_code == 200
        return [m["full_name"] for m in r.json()]

    assert masters() == ["M1", "M2"]
    assert masters(f"?procedure_ids={proc.id}") == ["M1", "M2"]
    assert masters(f"?procedure_ids={proc.id},{proc2.id}") == ["M1"]
    assert masters(f"?procedure_ids={retired.id}") == []


def test_branch_times_need_one_free_master_and_list_who_is_free(client, db_session):
    branch, master, proc = seed_min(db_session)
    second = Staff(
        full_name="M2",
        email="m2@example.com",
        role=StaffRole.master,
        branch_id=branch.id,
        password_hash=hash_password("x"),
        is_active=True,
    )
    db_session.add(second)
    db_session.flush()
    db_session.add(MasterProcedure(master_id=second.id, procedure_id=proc.id))
    db_session.commit()
    proc2 = db_session.scalar(select(Procedure).where(Procedure.name == "P2"))
    ten = "2030-01-01T10:00:00+07:00"

    def slots(procedure_ids=proc.id):
        r = client.get(
            f"/api/branches/{branch.id}/availability", params={"procedure_ids": procedure_ids, "date": "2030-01-01"}
        )
        assert r.status_code == 200
        return r.json()["slots"]

    def free_masters(start=ten):
        r = client.get(
            f"/api/branches/{branch.id}/masters", params={"procedure_ids": proc.id, "start_time": start}
        )
        assert r.status_code == 200
        return [m["full_name"] for m in r.json()]

    def book(master_id):
        return client.post(
            "/api/appointments",
            json={
                "branch_id": branch.id,
                "master_id": master_id,
                "procedure_ids": [proc.id],
                "client_name": "A",
                "client_phone": "1",
                "start_time": ten,
            },
        ).status_code

    assert ten in slots()
    assert free_masters() == ["M1", "M2"]

    assert book(master.id) == 201
    assert ten in slots()
    assert free_masters() == ["M2"]
    # Only M1 offers both, and M1 is busy.
    assert ten not in slots(f"{proc.id},{proc2.id}")

    assert book(second.id) == 201
    assert ten not in slots()
    assert free_masters() == []
    assert free_masters("2030-01-01T11:00:00+07:00") == ["M1", "M2"]


def test_branch_availability_says_when_no_master_offers_everything(client, db_session):
    branch, _, proc = seed_min(db_session)
    lonely = Procedure(name="P3", duration_minutes=30, price=Decimal("5.00"), is_active=True)
    db_session.add(lonely)
    db_session.commit()
    r = client.get(
        f"/api/branches/{branch.id}/availability",
        params={"procedure_ids": f"{proc.id},{lonely.id}", "date": "2030-01-01"},
    )
    assert r.json()["has_master"] is False
    assert r.json()["slots"] == []


def test_times_that_already_passed_today_are_not_offered(client, db_session):
    branch, master, proc = seed_min(db_session)
    branch.open_time, branch.close_time = time(0, 0), time(23, 59)
    db_session.commit()
    before = datetime.now(timezone.utc)
    today = before.astimezone(ZoneInfo(branch.timezone)).date().isoformat()
    for path, extra in ((f"/api/branches/{branch.id}/availability", {}), ("/api/availability", {"master_id": master.id})):
        r = client.get(path, params={"procedure_ids": proc.id, "date": today, **extra})
        assert r.status_code == 200
        body = r.json()
        assert all(datetime.fromisoformat(s) >= before for s in body["slots"] + body["late_slots"])
