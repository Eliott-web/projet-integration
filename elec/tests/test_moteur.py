import importlib.util
import pathlib
import sys
import types
from unittest.mock import patch


class MockGpio:
    BCM = "BCM"
    OUT = "OUT"

    def setmode(self, mode):
        self.mode = mode

    def setup(self, pin, mode):
        pass

    def cleanup(self):
        pass

    class PWM:
        def __init__(self, pin, frequency):
            self.pin = pin
            self.frequency = frequency
            self.calls = []

        def start(self, duty_cycle):
            self.duty_cycle = duty_cycle
            self.calls.append(("start", duty_cycle))

        def stop(self):
            self.calls.append(("stop",))

        def ChangeDutyCycle(self, duty_cycle):
            self.duty_cycle = duty_cycle


def load_moteur():
    gpio = MockGpio()
    sys.modules["RPi"] = types.SimpleNamespace(GPIO=gpio)
    sys.modules["RPi.GPIO"] = gpio

    paho = types.ModuleType("paho")
    paho_mqtt = types.ModuleType("paho.mqtt")
    paho_mqtt.client = types.SimpleNamespace()
    paho.mqtt = paho_mqtt
    sys.modules["paho"] = paho
    sys.modules["paho.mqtt"] = paho_mqtt
    sys.modules["paho.mqtt.client"] = paho_mqtt.client

    path = pathlib.Path(__file__).parents[1] / "fenetres" / "moteur.py"
    spec = importlib.util.spec_from_file_location("moteur_test", path)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


def test_angle_0_correspond_a_2_5_pourcent():
    moteur = load_moteur()
    assert moteur.angle_to_percent(0) == 2.5


def test_angle_180_correspond_a_12_5_pourcent():
    moteur = load_moteur()
    assert moteur.angle_to_percent(180) == 12.5


def test_start_initialise_deux_moteurs():
    moteur = load_moteur()
    with patch.object(moteur.time, "sleep"):
        moteur.start()
    assert len(moteur.pwms) == 2
    moteur.stop()


def test_pwm_est_coupee_apres_le_deplacement_et_reactivee_a_louverture():
    moteur = load_moteur()
    with patch.object(moteur.time, "sleep"):
        moteur.start()
        for pwm in moteur.pwms:
            pwm.calls.clear()

        moteur.open()
        assert [pwm.calls for pwm in moteur.pwms] == [
            [("start", moteur.angle_to_percent(10)), ("stop",)],
            [("start", moteur.angle_to_percent(100)), ("stop",)],
        ]
        for pwm in moteur.pwms:
            pwm.calls.clear()
        moteur.close()

    assert [pwm.calls for pwm in moteur.pwms] == [
        [("start", moteur.angle_to_percent(100)), ("stop",)],
        [("start", moteur.angle_to_percent(10)), ("stop",)],
    ]
