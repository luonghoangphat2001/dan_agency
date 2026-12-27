from abc import ABC, abstractmethod
from typing import Dict, Any


class WebScraper(ABC):
    """Abstract OOP interface for remote web extraction clients."""

    @abstractmethod
    async def scrape_web(self, target_url: str) -> Dict[str, Any]:
        raise NotImplementedError

    @abstractmethod
    async def get_system_status(self) -> Dict[str, Any]:
        raise NotImplementedError
