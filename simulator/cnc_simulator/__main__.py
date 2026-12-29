"""Entrypoint: python -m cnc_simulator"""

from __future__ import annotations

import logging

from .config import Settings
from .runner import SimulatorRunner


def main() -> None:
    settings = Settings.from_env()
    logging.basicConfig(
        level=getattr(logging, settings.log_level, logging.INFO),
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    SimulatorRunner(settings).run_forever()


if __name__ == "__main__":
    main()
