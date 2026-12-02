import json
from gpiozero import Button
from gpiozero.exc import GPIOZeroError
from signal import pause
import allumage.allumage as allumage
import paho.mqtt.client as mqtt
import fenetres.moteur as moteur
import temperature.dht11 as dht11


# MQTT
BROKER = "localhost"
PORT = 1883
USERNAME = "fenetre"
PASSWORD = "1234"
TOPICF = "projet/serre/fenetre"
TOPICT_CMD = "projet/serre/temperature/cmd"
TOPICT = "projet/serre/temperature"
TOPICH_CMD = "projet/serre/humidite/cmd"
TOPICH = "projet/serre/humidite"
TOPIC_GPIO_CMD = "projet/serre/gpio/cmd"

def on_connect(client, userdata, flags, reason_code, properties):
  print(f"Connexion avec code {reason_code}")
  client.subscribe(TOPICF)
  client.subscribe(TOPICT_CMD)
  client.subscribe(TOPICH_CMD)
  client.subscribe(TOPIC_GPIO_CMD)
  print("abonnement aux topics reussi")

def on_message(client, userdata, msg):
  try:
    commande = msg.payload.decode("utf-8")
  except UnicodeDecodeError as error:
    print(f"Message MQTT invalide : {error}")
    return

  if msg.topic == TOPICF:
    if commande == "open":
      moteur.open()
    elif commande == "close":
      moteur.close()
    else:
      print("ERREUR pas la bonne commande")

  elif msg.topic == TOPICT_CMD and commande == "read":
    temperature = dht11.read_temperature()
    if temperature is not None:
      print(f"Temperature : {temperature:.1f} °C")
      client.publish(TOPICT, f"{temperature:.1f}", qos=1)
    else:
      print("erreur avec l'humidité")

  elif msg.topic == TOPICH_CMD and commande == "read":
    humidity = dht11.read_humidity()
    if humidity is not None:
      print(f"Humidité : {humidity:.1f} %")
      client.publish(TOPICH, f"{humidity:.1f}", qos=1)
    else:
      print("erreur avec l'humidité")

  elif msg.topic == TOPIC_GPIO_CMD:
    try:
      commande_gpio = json.loads(commande)
      required_keys = {"pin", "state"}
      allowed_keys = (required_keys, required_keys | {"durationSeconds"})
      if not isinstance(commande_gpio, dict) or set(commande_gpio) not in allowed_keys:
        raise ValueError("le message doit contenir pin et state, avec durationSeconds en option")

      pin = commande_gpio["pin"]
      state = commande_gpio["state"]
      if type(pin) is not int or state not in ("on", "off"):
        raise ValueError("pin doit être un entier et state doit valoir on ou off")

      duration = commande_gpio.get("durationSeconds")
      if "durationSeconds" in commande_gpio and (
        state != "on" or type(duration) is not int or not 1 <= duration <= 86400
      ):
        raise ValueError("durationSeconds doit être un entier entre 1 et 86400 pour allumer")

      allumage.set_output(pin, state, duration)
      print(f"GPIO {pin} : {state}" + (f" pendant {duration} s" if duration else ""))
    except (GPIOZeroError, ValueError, TypeError) as error:
      print(f"Commande GPIO invalide : {error}")

# client mqtt
mqttc = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
mqttc.username_pw_set(USERNAME, PASSWORD)
mqttc.on_connect = on_connect
mqttc.on_message = on_message

# boucle qui fait tourner le code
moteur.start()
dht11.start()
try:
  print("connection au broker")
  mqttc.connect(BROKER, PORT, 60)
  mqttc.loop_forever()

except KeyboardInterrupt:
  pass
finally:
  mqttc.disconnect()
  allumage.cleanup()
  moteur.stop()
  dht11.cleanup()

#bouton = Button(27, bounce_time=0.05)  # bounce_time : anti-rebond
#bouton.when_pressed = lambda: allumage.tourner(0)  # lambda sert à ajouter la variable à la fonction
#bouton.when_released = allumage.arreter

#try:
#    pause()
#finally:
#    allumage.arreter()   # sécurité : allumage à l'arrêt en quittant
