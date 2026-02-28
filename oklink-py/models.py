from typing import TypedDict, List, Any, Optional, Generic, TypeVar

T = TypeVar("T")

class OKLinkResponse(TypedDict, Generic[T]):
    """
    Base OKLink API response structure.
    """
    code: str
    msg: str
    data: List[T]

class AddressInfo(TypedDict):
    """
    Basic address information.
    """
    chainFullName: str
    chainShortName: str
    address: str
    balance: str
    balanceSymbol: str
    transactionCount: str
    verifying: Optional[bool]
    sendAmount: str
    receiveAmount: str
    tokenAmount: str
    totalTokenValue: str
    createTime: str
    lastTransactionTime: str
