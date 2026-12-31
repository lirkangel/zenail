"""Vietnamese sample data, and how the first English samples map onto it.

Prices are typical mid-range prices for Ho Chi Minh City and Hanoi (December 2026) and
durations are estimates for one technician. The salon should replace both with its own.
"""

from datetime import time
from decimal import Decimal
from typing import NamedTuple


class SampleBranch(NamedTuple):
    name: str
    address: str
    open_time: time
    close_time: time
    legacy_name: str


class SampleProcedure(NamedTuple):
    category: str
    name: str
    duration: int
    price: Decimal
    description: str
    legacy_name: str | None = None


class SampleClient(NamedTuple):
    name: str
    phone: str
    email: str


# The street numbers are made up.
BRANCHES = [
    SampleBranch(
        "Zenail Nguyễn Trãi", "128 Nguyễn Trãi, Phường Bến Thành, TP. Hồ Chí Minh", time(9), time(20), "Zenail Central"
    ),
    SampleBranch(
        "Zenail Thảo Điền", "45 Thảo Điền, Phường An Khánh, TP. Hồ Chí Minh", time(10), time(21), "Zenail Riverside"
    ),
]

ADMIN_NAME = "Hoàng Minh Đức"
MANAGER_NAMES = ["Phan Quỳnh Như", "Bùi Tuấn Kiệt"]
MASTER_NAMES = [
    ["Nguyễn Mai Linh", "Trần Ngọc Vy", "Lê Thảo My"],
    ["Phạm Khánh An", "Võ Thuỳ Trang", "Đặng Ngọc Yến"],
]

# "010" is not a mobile prefix, so a message to these numbers cannot reach anyone.
CLIENTS = [
    SampleClient("Nguyễn Thu Hà", "0100 000 001", "client1@example.com"),
    SampleClient("Trần Bảo Ngọc", "0100 000 002", "client2@example.com"),
    SampleClient("Lê Phương Anh", "0100 000 003", "client3@example.com"),
    SampleClient("Phạm Hồng Nhung", "0100 000 004", "client4@example.com"),
]

HANDS, FEET, EXTENSIONS, ART, REMOVAL = "Móng tay", "Móng chân", "Nối & đắp móng", "Trang trí", "Tháo & sửa móng"


def _p(category: str, name: str, duration: int, thousand: int, description: str, legacy: str | None = None):
    return SampleProcedure(category, name, duration, Decimal(thousand * 1000), description, legacy)


PROCEDURES = [
    _p(HANDS, "Cắt da, sửa form móng tay", 30, 40, "Cắt da, dũa và sửa form móng.", "Manicure (Classic)"),
    _p(HANDS, "Sơn gel tay", 45, 120, "Một màu, trơn hoặc thạch. Chưa gồm cắt da.", "Manicure (Gel)"),
    _p(HANDS, "Sơn mắt mèo hoặc tráng gương", 60, 150, "Hiệu ứng ánh kim cho cả bộ móng tay."),
    _p(FEET, "Cắt da, sửa form móng chân", 30, 50, "Cắt da, dũa và sửa form móng chân."),
    _p(FEET, "Sơn gel chân", 45, 120, "Một màu, trơn hoặc thạch. Chưa gồm cắt da.", "Pedicure (Classic)"),
    _p(FEET, "Chà gót, ngâm và massage chân", 60, 150, "Ngâm chân, tẩy da chết, chà gót và massage.", "Pedicure (Spa)"),
    _p(EXTENSIONS, "Đắp gel móng thật (BIAB)", 75, 150, "Lớp gel dày bảo vệ móng mỏng, yếu. Chưa gồm sơn màu."),
    _p(EXTENSIONS, "Úp móng", 60, 130, "Gắn móng giả có sẵn form, tạo độ dài nhanh. Chưa gồm sơn màu."),
    _p(EXTENSIONS, "Nối móng đắp gel", 120, 250, "Nối dài và tạo form móng bằng gel. Chưa gồm sơn màu."),
    _p(EXTENSIONS, "Đắp bột", 120, 300, "Nối hoặc phủ móng bằng bột, cứng và bền. Chưa gồm sơn màu."),
    _p(EXTENSIONS, "Dặm móng gel", 75, 150, "Dặm lại phần móng mới mọc của bộ gel cũ."),
    _p(ART, "French hoặc ombre", 15, 100, "Cả bộ móng. Chọn kèm một loại sơn hoặc nối móng."),
    _p(ART, "Vẽ móng", 30, 100, "Giá từ, tuỳ mẫu và số ngón. Chọn kèm một loại sơn.", "Nail Art (Add-on)"),
    _p(ART, "Đính đá, charm", 15, 50, "Giá từ, tuỳ loại đá và số lượng. Chọn kèm một loại sơn."),
    _p(REMOVAL, "Tháo sơn gel", 30, 30, "Chọn thêm nếu móng đang có sơn gel cũ.", "Removal (Gel)"),
    _p(REMOVAL, "Tháo móng úp, gel hoặc bột", 30, 50, "Chọn thêm nếu đang có móng úp, móng nối hoặc đắp."),
    _p(REMOVAL, "Vá móng gãy (1 móng)", 15, 25, "Vá hoặc làm lại một móng bị gãy."),
]
