---
slug: que-es-el-cnc
title: ¿Qué es el CNC?
summary: Del control manual al control numérico por ordenador.
order: 1
minutes: 5
---

## Control numérico por ordenador

El **CNC** (*Computer Numerical Control*) es el sistema que gobierna el movimiento de una máquina herramienta a partir de un programa. El operario ya no gira volantes: el programa define coordenadas, velocidades y secuencias, y el controlador ejecuta la trayectoria con precisión repetible.

### Componentes esenciales

- **Controlador** (Fanuc, Siemens SINUMERIK, Heidenhain…): interpreta el programa y gobierna los servomotores.
- **Accionamientos y husillo**: convierten las órdenes en movimiento de los ejes y giro de la herramienta o de la pieza.
- **Sistema de medida**: encóders en los motores y, en máquinas de precisión, reglas ópticas en los ejes.
- **Máquina herramienta**: bancada, guías, husillos de bolas, mesa, cambiador de herramientas.
- **Programa CNC**: instrucciones (normalmente G-code ISO) que describen el proceso.

### CAD, CAM y CNC

1. **CAD** diseña la pieza en 2D o 3D.
2. **CAM** calcula las trayectorias de herramienta y genera el programa con un *postprocesador* específico del control.
3. **CNC** ejecuta el programa en la máquina.

### Ventajas y contrapartida

Repetibilidad, tolerancias ajustadas, producción flexible y trazabilidad del proceso. La contrapartida es que un error de programación o de preparación se repite con la misma precisión: por eso la verificación previa es obligatoria.

> Todas las máquinas de esta plataforma son virtuales. Los parámetros son didácticos y no sustituyen a los datos del fabricante ni a la formación oficial.
