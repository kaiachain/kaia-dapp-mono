import httpx
import logging
from typing import Any, Dict, Optional, TypeVar

T = TypeVar("T")

logger = logging.getLogger(__name__)

class OKLinkClient:
    """
    Base asynchronous client for OKLink API.
    
    Attributes:
        api_key (str): OKLink API Key.
        base_url (str): Base URL for the OKLink API.
    """

    def __init__(self, api_key: str, base_url: str = "https://www.oklink.com"):
        """
        Initializes the OKLink API client.
        
        Args:
            api_key (str): Your OKLink API access key.
            base_url (str): The base URL for API requests. Defaults to https://www.oklink.com.
        """
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        self.headers = {
            "OK-ACCESS-KEY": self.api_key,
            "Accept": "application/json",
            "Content-Type": "application/json"
        }

    async def _make_request(
        self,
        method: str,
        endpoint: str,
        params: Optional[Dict[str, Any]] = None,
        json_data: Optional[Dict[str, Any]] = None,
        timeout: int = 30
    ) -> Dict[str, Any]:
        """
        Internal method to execute asynchronous HTTP requests.
        
        Args:
            method (str): HTTP method (GET, POST, etc.).
            endpoint (str): API endpoint (starting with /).
            params (Optional[Dict[str, Any]]): URL query parameters.
            json_data (Optional[Dict[str, Any]]): JSON request body.
            timeout (int): Request timeout in seconds.
            
        Returns:
            Dict[str, Any]: The parsed JSON response.
            
        Raises:
            httpx.HTTPStatusError: If the response status code indicates an error.
            httpx.RequestError: If an error occurs during the request.
        """
        url = f"{self.base_url}{endpoint}"
        
        async with httpx.AsyncClient(headers=self.headers, timeout=timeout) as client:
            try:
                response = await client.request(
                    method=method,
                    url=url,
                    params=params,
                    json=json_data
                )
                response.raise_for_status()
                return response.json()
            except httpx.HTTPStatusError as e:
                logger.error(f"HTTP error occurred: {e.response.status_code} - {e.response.text}")
                raise
            except httpx.RequestError as e:
                logger.error(f"An error occurred while requesting {e.request.url!r}: {e}")
                raise
