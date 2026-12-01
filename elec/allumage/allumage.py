from gpiozero import OutputDevice
from time import sleep

def allumer(pin,temps):
    gpio_en = OutputDevice(pin,active_high=True)
    if temps <= 0:
        raise ValueError("temps doit être supérieur à 0")
    gpio_en.on()
    try:
        sleep(temps)
    finally:
        gpio_en.off()