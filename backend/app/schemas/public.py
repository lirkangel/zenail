from datetime import datetime, time
from decimal import Decimal

from pydantic import EmailStr
from sqlmodel import Field, SQLModel

from app.schemas.customer import CustomerPreferenceOut, CustomerTagOut
from app.models.enums import AppointmentStatus


class BranchOut(SQLModel):
    id: int
    name: str
    address: str | None = None
    phone: str | None = None
    timezone: str
    open_time: time
    close_time: time
    currency_code: str


class MasterOut(SQLModel):
    id: int
    full_name: str


class ProcedureOut(SQLModel):
    id: int
    name: str
    description: str | None = None
    category: str | None = None
    duration_minutes: int
    price: Decimal


class AvailabilityOut(SQLModel):
    master_id: int
    procedure_id: int | None = None
    procedure_ids: list[int]
    date: str
    branch_timezone: str
    total_duration_minutes: int
    total_price: Decimal
    slots: list[datetime]
    # Start times where the visit would run past closing, so not every procedure may get done.
    late_slots: list[datetime] = Field(default_factory=list)
    close_time: time


class BranchAvailabilityOut(SQLModel):
    # False when no single master of the branch offers all the chosen procedures.
    has_master: bool
    total_duration_minutes: int
    total_price: Decimal
    slots: list[datetime]
    late_slots: list[datetime]
    close_time: time


class AppointmentCreate(SQLModel):
    branch_id: int
    master_id: int
    procedure_id: int | None = None
    procedure_ids: list[int] = Field(default_factory=list)
    client_name: str
    client_phone: str
    client_email: EmailStr | None = None
    start_time: datetime
    # The guest was told the visit may run past closing and wants the time anyway.
    allow_late_finish: bool = False


class AppointmentProcedureOut(SQLModel):
    id: int
    name: str
    duration_minutes: int
    price: Decimal


class AppointmentCustomerSummaryOut(SQLModel):
    id: int
    full_name: str
    phone: str
    email: str | None = None
    notes: str | None = None


class AppointmentOut(SQLModel):
    id: int
    booking_reference: str
    branch_id: int
    master_id: int
    customer_id: int | None = None
    master_name: str | None = None
    procedure_id: int
    procedure_ids: list[int]
    procedures: list[AppointmentProcedureOut]
    client_name: str
    client_phone: str
    client_email: str | None = None
    start_time: datetime
    end_time: datetime
    total_duration_minutes: int
    price: Decimal
    status: AppointmentStatus


class StaffAppointmentOut(AppointmentOut):
    """Appointment as seen by staff: adds internal CRM context.

    Never use as a response model on public (guest) routes.
    """

    customer_summary: AppointmentCustomerSummaryOut | None = None
    customer_tags: list[CustomerTagOut] = Field(default_factory=list)
    customer_preferences: list[CustomerPreferenceOut] = Field(default_factory=list)
