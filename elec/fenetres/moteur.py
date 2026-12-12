import RPi.GPIO as GPIO
import paho.mqtt.client as mqtt
import time

# Configuration des moteurs
# (GPIO, angle ouverture, angle fermeture)
SERVOS = [
    (18, 10, 100),
    (12, 100, 10),
]
alim = 16
FREQUENCY = 50
MOVE_TIME = 1.5

# Configuration MQTT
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
    print("Abonnement au topic réussi")


def on_message(client, userdata, msg):
    commande = msg.payload.decode("utf-8").strip().lower()

    print(f"Commande reçue : {commande}")

    if commande == "open":
        open()

    elif commande == "close":
        close()

    else:
        print("ERREUR : commande incorrecte")


def run():
    mqttc = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
    mqttc.username_pw_set(USERNAME, PASSWORD)
    mqttc.on_connect = on_connect
    mqttc.on_message = on_message

    try:
        start()
        print("Connexion au broker")
        mqttc.connect(BROKER, PORT, 60)
        mqttc.loop_forever()

    except KeyboardInterrupt:
        print("Arrêt du programme")

    finally:
        mqttc.disconnect()
        stop()


if __name__ == "__main__":
    run()
