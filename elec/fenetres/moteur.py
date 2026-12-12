import RPi.GPIO as GPIO
import paho.mqtt.client as mqtt
import time

# moteurs : (pin, angle_open, angle_close)
SERVOS = [
  (18, 10, 100),
  (12, 110, 20),    # angles inversés par rapport au moteur 18
]
alim = 16
FREQUENCY = 50
MOVE_TIME = 1.5
pwms = []

def angle_to_percent(angle):
  start = 2.5
  end = 12.5
  ratio = (end - start) / 180
  return start + angle * ratio

def start():
  GPIO.setmode(GPIO.BCM)
  for pin, angle_open, angle_close in SERVOS:
    GPIO.setup(pin, GPIO.OUT)
    p = GPIO.PWM(pin, 50)  # 50Hz -> 20ms
    p.start(angle_to_percent(angle_close))
    pwms.append(p)

def stop():
  for p in pwms:
    p.stop()
  pwms.clear()
  GPIO.cleanup()

def open():
  if not pwms:
    raise RuntimeError("Les moteurs ne sont pas démarrés")
  for p, (pin, angle_open, angle_close) in zip(pwms, SERVOS):
    p.ChangeDutyCycle(angle_to_percent(angle_open))

def close():
  if not pwms:
    raise RuntimeError("Les moteurs ne sont pas démarrés")
  for p, (pin, angle_open, angle_close) in zip(pwms, SERVOS):
    p.ChangeDutyCycle(angle_to_percent(angle_close))

# MQTT
BROKER = "localhost"
PORT = 1883
USERNAME = "fenetre"
PASSWORD = "1234"
TOPIC = "projet/serre/fenetre"


def angle_to_percent(angle):
    start = 2.5
    end = 12.5
    ratio = (end - start) / 180
    return start + angle * ratio


def start():
    GPIO.setmode(GPIO.BCM)
    GPIO.setup(alim, GPIO.OUT, initial=GPIO.HIGH)

    # Initialisation des GPIO sans activer les moteurs
    for pin, angle_open, angle_close in SERVOS:
        GPIO.setup(pin, GPIO.OUT, initial=GPIO.LOW)

    print("GPIO initialisés - moteurs désactivés")


def stop():
    for pin, _, _ in SERVOS:
        GPIO.output(pin, GPIO.LOW)

    GPIO.cleanup()
    print("GPIO désactivés")


def move(commande):
    pwms = []

    try:
        # Préparation des deux moteurs
        for pin, angle_open, angle_close in SERVOS:

            if commande == "open":
                angle = angle_open
            else:
                angle = angle_close

            p = GPIO.PWM(pin, FREQUENCY)
            pwms.append((p, pin, angle))

        # Activation des deux moteurs
        for p, pin, angle in pwms:
            p.start(angle_to_percent(angle))

        print(f"Mouvement des deux moteurs : {commande}")

        # Les deux moteurs bougent pendant ce délai
        time.sleep(MOVE_TIME)

    finally:
        # Arrêt complet des signaux PWM
        for p, pin, angle in pwms:
            p.stop()
            GPIO.output(pin, GPIO.LOW)

        print("Moteurs arrêtés - PWM désactivés")


def open():
    move("open")


def close():
    move("close")


def on_connect(client, userdata, flags, reason_code, properties):
  print(f"Connexion avec code {reason_code}")
  client.subscribe(TOPIC)
  print("abonnement au topic reussi")

def on_message(client, userdata, msg):
  commande = msg.payload.decode("utf-8")
  print(commande)
  if commande == "open":
    open()
  elif commande == "close":
    close()
  else:
    print("ERREUR pas la bonne commande")

def run():
  mqttc = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
  mqttc.username_pw_set(USERNAME, PASSWORD)
  mqttc.on_connect = on_connect
  mqttc.on_message = on_message

  try:
    start()
    print("connection au broker")
    mqttc.connect(BROKER, PORT, 60)
    mqttc.loop_forever()
  except KeyboardInterrupt:
    mqttc.disconnect()
    stop()


if __name__ == "__main__":
    run()
