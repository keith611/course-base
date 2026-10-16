from pydantic import BaseModel


class AdminPurchaseOut(BaseModel):
    orderId: str
    customerEmail: str
    documentTitle: str
    universityName: str
    amount: float
    currency: str
    paymentMethod: str | None = None
    paymentStatus: str
    orderStatus: str
    createdAt: str


class AdminPurchaseListResponse(BaseModel):
    results: list[AdminPurchaseOut]
    total: int


class AnalyticsSummary(BaseModel):
    totalDocuments: int
    publishedDocuments: int
    totalPurchases: int
    totalRevenue: float
    todayRevenue: float
    weekRevenue: float
    monthRevenue: float
    pendingPayments: int


class TimeSeriesPoint(BaseModel):
    date: str
    value: float


class TopItem(BaseModel):
    label: str
    count: int


class AnalyticsResponse(BaseModel):
    summary: AnalyticsSummary
    revenueOverTime: list[TimeSeriesPoint]
    salesOverTime: list[TimeSeriesPoint]
    topDocuments: list[TopItem]
    topCategories: list[TopItem]
    topUniversities: list[TopItem]
