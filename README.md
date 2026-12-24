# Control

Centro de control personal: una app para el teléfono (y después la computadora) que reúne en un solo lugar los frentes de la vida diaria.

## ¿Qué hará?

- **No olvidar:** pendientes, citas, trámites y pagos, ordenados por prioridad.
- **Qué sigue:** un inicio con lo más urgente primero y un calendario con filtros por frente.
- **Ver el dinero:** tarjetas, moto, manutención, bolsa e ingresos, con simuladores de "¿qué pasa si…?".

Frentes: María, Dinero, Casa, Trabajo, EXACER y Personal.

## Cómo funciona

- Es una **app web** (PWA): se abre desde el navegador y se puede instalar en la pantalla de inicio del teléfono.
- **Los datos se guardan en el propio teléfono** (IndexedDB), no en un servidor.
- Respaldos y cambios con IA por **paquetes ZIP**, con respaldo automático antes de aplicar cualquier cambio.

## Estado

**Fase 1 lista:** la maqueta aprobada ya es una app que guarda en el teléfono.

- Todo lo de la maqueta funciona y se queda guardado al cerrar la app.
- Antes de cada cambio se guarda un respaldo en el teléfono (los últimos 80). En Personalizar › Historial de cambios puedes regresar a cualquiera.
- Personalizar › Guardar mis datos en un archivo: un respaldo para guardar en Drive, WhatsApp o el correo. Con "Cargar un archivo de datos" lo vuelves a poner.
- Funciona sin internet una vez abierta, y se puede instalar en la pantalla de inicio.

### Hasta la versión 1.11 (24 dic 2026)

- Citas con "¿A qué vas?" y ambulancia ligada: se pide 7 días antes (fin de semana → viernes), con estados por pedir, en proceso, confirmada y no se pudo.
- La incapacidad vive en una sola tarjeta de Inicio.
- Cada frente tiene "Pendientes y notas"; lo abierto sale en Inicio en "Por hacer".
- Personalizar › Cargar un archivo de datos también acepta paquetes `"tipo": "agregar"`, que suman sin reemplazar.
- Este repositorio es público: los paquetes y datos personales nunca se suben aquí.

**Por mejorar:** lo que salga de usar la app.

**Tus datos no están en este código.** El código solo trae la app vacía. Tus saldos, deudas y lo de María se cargan con un archivo privado y viven solo en tu teléfono.

## Fases

1. Base diaria y respaldos ✅
2. Dinero: datos reales, ajustes de tarjeta y moto, lo que falta del simulador
3. Ciclo con IA: paquetes ZIP de cambios, con respaldo antes de aplicar
4. Calendario: lo que falte, y avisos con las alarmas del teléfono
5. Módulos: expediente y medicamentos de María, Casa, EXACER, Personal

## Cómo está hecho (para quien programe)

- Sin paso de compilación: archivos estáticos (`index.html`, `css/`, `js/`), listos para GitHub Pages.
- `index.html` lleva la plantilla de la maqueta aprobada dentro de `<template id="tpl">`; `js/plantilla.js` la convierte en pantalla con [Preact](https://preactjs.com) (en `vendor/`).
- `js/logica.js`: toda la lógica de pantallas (la de la maqueta). `js/almacen.js`: IndexedDB. `js/main.js`: arranque, guardado automático, respaldos, exportar e importar.
- `sw.js`: copia para usar sin internet. Al publicar una versión nueva, cambia `VERSION` en `sw.js` y en `js/main.js`.
- Para probar en la computadora: `python3 -m http.server` en esta carpeta y abrir `http://localhost:8000`.
