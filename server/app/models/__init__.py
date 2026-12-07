from app.models.user import User
from app.models.property import Property
from app.models.room import Room
from app.models.bed import Bed
from app.models.tenancy import Tenancy
from app.models.invoice import RentInvoice
from app.models.payment import Payment
from app.models.complaint import Complaint, ComplaintComment
from app.models.notice import Notice
from app.models.attendance import Attendance

ALL_DOCUMENT_MODELS = [
    User,
    Property,
    Room,
    Bed,
    Tenancy,
    RentInvoice,
    Payment,
    Complaint,
    Notice,
    Attendance,
]

__all__ = [
    "User",
    "Property",
    "Room",
    "Bed",
    "Tenancy",
    "RentInvoice",
    "Payment",
    "Complaint",
    "ComplaintComment",
    "Notice",
    "Attendance",
    "ALL_DOCUMENT_MODELS",
]

