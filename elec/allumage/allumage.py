from gpiozero import OutputDevice
from math import isfinite
from time import sleep
from threading import RLock, Timer

_outputs = {}
_timers = {}
_lock = RLock()


def _get_output(pin):
    if type(pin) is not int:
        raise ValueError("pin doit être un entier")
    if pin not in _outputs:
        _outputs[pin] = OutputDevice(pin, active_high=True, initial_value=False)
    return _outputs[pin]


def _turn_off(pin, timer):
    with _lock:
        if _timers.get(pin) is not timer:
            return
        del _timers[pin]
        _get_output(pin).off()


def set_output(pin, state, duration=None):
    if state not in ("on", "off"):
        raise ValueError("state doit valoir on ou off")
    if duration is not None and (
        state != "on" or type(duration) not in (int, float) or not isfinite(duration) or duration <= 0
    ):
        raise ValueError("duration doit être positif et associé à l’état on")

    with _lock:
        previous_timer = _timers.pop(pin, None)
        if previous_timer is not None:
            previous_timer.cancel()

        gpio_en = _get_output(pin)
        if state == "on":
            gpio_en.on()
            if duration is not None:
                timer = Timer(duration, lambda: _turn_off(pin, timer))
                timer.daemon = True
                _timers[pin] = timer
                timer.start()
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
    with _lock:
        for timer in _timers.values():
            timer.cancel()
        _timers.clear()
        for gpio_en in _outputs.values():
            gpio_en.off()
            gpio_en.close()
        _outputs.clear()