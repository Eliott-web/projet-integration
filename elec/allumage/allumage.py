from gpiozero import OutputDevice
from time import sleep

_outputs = {}


def _get_output(pin):
    if type(pin) is not int:
        raise ValueError("pin doit être un entier")
    if pin not in _outputs:
        _outputs[pin] = OutputDevice(pin, active_high=True, initial_value=False)
    return _outputs[pin]


def set_output(pin, state):
    if state not in ("on", "off"):
        raise ValueError("state doit valoir on ou off")
    gpio_en = _get_output(pin)
    if state == "on":
        gpio_en.on()
    else:
        gpio_en.off()


def allumer(pin,temps):
    if temps <= 0:
        raise ValueError("temps doit être supérieur à 0")
    set_output(pin, "on")
    try:
        sleep(temps)
    finally:
        set_output(pin, "off")


def cleanup():
    for gpio_en in _outputs.values():
        gpio_en.off()
        gpio_en.close()
    _outputs.clear()