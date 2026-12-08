import RPi.GPIO as GPIO
import paho.mqtt.client as mqtt
import time

# moteurs : (pin, angle_open, angle_close)
SERVOS = [
  (18, 10, 100),
  (12, 100, 10),    # angles inversés par rapport au moteur 18
]
MOVE_DURATION_SECONDS = 0.5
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
    pwms.append(p)
  close()

def stop():
  for p in pwms:
    p.stop()
  pwms.clear()
  GPIO.cleanup()

def open():
  _move_to("open")

def close():
  _move_to("close")

def _move_to(position):
  if not pwms:
    raise RuntimeError("Les moteurs ne sont pas démarrés")
  duties = [
    angle_to_percent(angle_open if position == "open" else angle_close)
    for _, angle_open, angle_close in SERVOS
  ]
  started = []
  try:
    for p in pwms:
      p.start(0)
      started.append(p)
    for p, duty in zip(pwms, duties):
      p.ChangeDutyCycle(duty)
    time.sleep(MOVE_DURATION_SECONDS)
  finally:
    for p in started:
      p.stop()

# MQTT
BROKER = "localhost"
PORT = 1883
USERNAME = "fenetre"
PASSWORD = "1234"
TOPIC = "projet/serre/fenetre"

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
