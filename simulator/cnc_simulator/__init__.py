"""CNC Academy virtual factory simulator.

Publishes machine events over MQTT using the same contract as the embedded C#
simulator. Pure simulation logic lives in :mod:`cnc_simulator.machine` and has no
dependency on paho-mqtt, which keeps it unit-testable.
"""

__all__ = ["__version__"]

__version__ = "1.0.0"
