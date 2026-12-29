---
slug: logica-ladder
title: Lógica ladder
summary: Contactos, bobinas, serie y paralelo, y el circuito marcha-paro con enclavamiento.
order: 4
minutes: 18
---

## El lenguaje de los electricistas

El **diagrama de contactos** (*ladder*, LD) nació para que los técnicos que montaban cuadros de relés pudieran programar un PLC sin aprender un lenguaje nuevo. Se lee como un esquema eléctrico: dos barras verticales (la de la izquierda «da corriente») y escalones horizontales entre ellas. Cada escalón calcula una condición y la escribe en una variable.

### Los tres símbolos básicos

| Símbolo | Nombre | Qué hace |
| --- | --- | --- |
| `–\| \|–` | Contacto normalmente abierto (NA) | Deja pasar la corriente si su variable vale 1 |
| `–\|/\|–` | Contacto normalmente cerrado (NC) | Deja pasar la corriente si su variable vale 0 |
| `–( )–` | Bobina | Escribe 1 en su variable si le llega corriente; 0 si no |

Ojo: «abierto» y «cerrado» describen el contacto **en el programa**, no el botón físico. Un contacto NC no es un botón NC: es una condición «si vale 0».

### Serie es Y, paralelo es O

- Dos contactos **en serie**: la corriente solo pasa si los dos dejan pasar → **Y** lógica.
- Dos contactos **en paralelo** (dos ramas): basta con que pase por una → **O** lógica.

Cualquier condición combinacional se escribe así. «El husillo puede girar si la puerta está cerrada **y** hay pieza **y** (se pulsa marcha **o** ya estaba girando)».

### El circuito marcha-paro

Es el escalón más famoso de la automatización. Un pulsador de marcha es **momentáneo**: vale 1 mientras lo pulsas y 0 al soltarlo. Si la bobina del motor dependiera solo de él, el motor se pararía al soltar. La solución es el **enclavamiento** (o autorretención): un contacto del propio motor en paralelo con marcha.

```widget
diagram
ladder-marcha-paro
```

Léelo en orden:

1. Al pulsar MARCHA, la rama superior deja pasar, PARO (NC) deja pasar porque vale 0, la puerta está cerrada: **MOTOR = 1**.
2. Al soltar MARCHA, la rama inferior sigue dejando pasar porque MOTOR ya vale 1: el motor **se mantiene**.
3. Al pulsar PARO (vale 1), su contacto NC se abre y corta todo el escalón: MOTOR = 0. Al soltarlo, ninguna rama deja pasar (ni MARCHA ni MOTOR valen 1): el motor sigue parado.

Si se pulsan MARCHA y PARO a la vez, gana PARO porque está en serie con todo. Es lo que se quiere: **la parada tiene prioridad**.

### Pruébalo

El simulador ejecuta este programa en un PLC con ciclo de scan real. Arranca, suelta, abre la puerta y espera a la bomba de taladrina. Después carga los escenarios con fallo: cada uno reproduce un error típico de puesta en marcha.

```widget
simulator
plc-ladder
```

### Del botón físico al contacto

En una máquina real el pulsador de paro se cablea **normalmente cerrado**: la entrada del PLC vale 1 en reposo y 0 al pulsar. Así, si se rompe el cable, la entrada cae a 0 y la máquina para (fallo seguro). En el programa se usa entonces un contacto **NA** de esa entrada. El simulador usa el convenio didáctico «pulsado = 1» para que el esquema se lea más fácil; lo importante es que la lógica para el motor cuando se pulsa PARO **y** cuando falla el cable.

Recuerda además lo visto en la primera lección: la parada de emergencia y los enclavamientos de puerta de una máquina real no dependen de este programa, sino de un circuito o PLC de seguridad. Lo que ves aquí es la lógica funcional.

### Comprueba

```widget
exercise
pregunta: Un PLC tiene un ciclo de scan de 8 ms y la entrada no tiene filtro. ¿Cuánto debe durar como mínimo un pulso para que el PLC lo lea con seguridad?
respuesta: 8
tolerancia: 0
unidad: ms
pista: Las entradas solo se leen una vez por ciclo. ¿Qué pulso no puede «caer» entre dos lecturas?
solucion: El pulso debe durar al menos un ciclo completo (8 ms); uno más corto puede empezar justo después de una lectura y terminar antes de la siguiente.
```

```widget
exercise
pregunta: En el escalón marcha-paro, el motor está en marcha y se pulsan a la vez MARCHA y PARO. ¿Qué valor tendrá MOTOR tras el ciclo? (1 o 0)
respuesta: 0
tolerancia: 0
unidad: 
pista: PARO está en serie con las dos ramas en paralelo.
solucion: 0: el contacto NC de PARO se abre y corta el escalón entero, venga la corriente por MARCHA o por el enclavamiento. La parada tiene prioridad.
```
