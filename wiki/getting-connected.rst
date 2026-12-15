Getting Connected
=================

ArduConfigurator talks to your flight controller through a **connection source**
chosen on the landing screen. Pick the one that matches your setup, then click
**Connect**.

Serial / USB (Web Serial)
-------------------------

The default for a flight controller plugged into your computer over USB.

1. Plug the flight controller into a USB port.
2. Choose **Serial / USB** as the source. Open **Serial options** if needed,
   then click **Connect**.
3. The browser shows a port-picker dialog. Select the flight controller's port
   and confirm.

.. note::

   Most ArduPilot boards expose **two USB serial ports**: one carries MAVLink,
   the other is SLCAN/console. The app probes for heartbeats to find the MAVLink
   port when **Find MAVLink on other authorized ports** is enabled. If the
   first port is silent, it tries the other. If you land on the
   wrong one, disconnect and reconnect.

   Boards of the same model share USB identifiers, so with several plugged in the app
   uses the port you pick in the dialog. A port remembered from an earlier
   session never overrides it. **Choose a different port** on the landing
   screen reopens the dialog.

.. warning::

   Web Serial needs a Chromium-based browser (Chrome, Edge, Brave, Opera), an
   HTTPS origin and a desktop OS: Chrome 89+ on ChromeOS, Linux, macOS and
   Windows. If **Serial / USB** is greyed out as *(n/a)*, this browser does not
   have it.

Serial options
~~~~~~~~~~~~~~

The landing screen and header share one **Serial options** panel. It offers:

* Baud rate, including custom positive integer values.
* Data bits (7 or 8), parity (none, even or odd) and stop bits (1 or 2).
* Flow control (none or hardware RTS/CTS).
* DTR and RTS independently: browser default, low or high.
* **Find MAVLink on other authorized ports**, for boards with separate
  MAVLink and console interfaces. Turn this off to stay on the selected port.
* Heartbeat timeout, from 1 to 60 seconds, used for connection, port search
  and recovery.

Defaults are 115200 baud, 8N1, no flow control and unchanged control lines.
Settings are saved in this browser and reused for every open, including
port detection and reconnects. Disconnect before editing them. Hardware
flow control manages RTS, so the manual RTS control is disabled in that mode.
The old USB/ELRS selection is migrated to equivalent editable values.

Browsers apply explicit DTR/RTS levels only after opening the port, before
MAVLink traffic. Some modules can still briefly reset at open.

ExpressLRS MAVLink over USB
-------------------------

Select **Serial / USB**, open **Serial options**, and set:

* Baud rate: **460800**.
* Data bits: **8**, parity: **None**, stop bits: **1**.
* Flow control: **None**, DTR: **Low**, RTS: **Low**.
* **Find MAVLink on other authorized ports**: off.
* Heartbeat timeout: **12 seconds**.

Pick the **transmitter module's** USB serial port. Close QGroundControl and
other programs using that port before connecting. Configure both ELRS ends
for MAVLink and the flight controller's receiver UART for MAVLink2 at the
receiver's baud rate. Standalone operation uses ELRS settings saved for Model
ID 0. These options do not change aircraft or radio parameters.

A radio may need our outgoing GCS heartbeat before it forwards telemetry.
With port search off, a silent radio does not cause a switch to another
connected aircraft. Use **Choose a different port** to select another module.
Web Serial exposes USB vendor/product IDs, not unique serial numbers;
with several identical adapters, select the intended module explicitly.

An RF telemetry interruption does not itself close the USB port. Normal
MAVLink parameter retry/recovery and connection status handling remain in
effect. Flight behavior on link loss is controlled by the aircraft's failsafe
parameters. Use QGroundControl for flight operations; this application
remains a configurator.

USB (WebUSB) — Android
----------------------

Chrome on Android has Web Serial (M148/149), but USB serial there rides the new
Android Serial API, which Chromium says arrives *"in 2026Q2 on a limited set of
devices"*. On every other device the picker opens empty: a Galaxy with a board
plugged in reports *"Failed to execute 'requestPort' on 'Serial': No port
selected by user"*.

**WebUSB** works today. Android ships no CDC-ACM driver, so nothing claims the
board's serial interface before the browser does. Both
options stay on Android (a device with the Android Serial API can use plain
Serial), but **USB (WebUSB)** is the default there. On the desktop it is not
offered: the operating system owns that interface and claiming it fails.

Pick **USB (WebUSB)**, tap **Connect**, and choose the flight controller from
the browser's device list. The picker is filtered to ArduPilot's USB identifiers
(``1209:5740`` for boards with two USB serial ports, ``1209:5741`` for one), so
it lists only the board. Chrome remembers the grant
per site, so later sessions reconnect without asking again.

The link claims the **first** CDC interface, which on an ArduPilot board is
MAVLink (the second is SLCAN). If the board answers but no heartbeat arrives,
give it a few seconds to finish booting and reconnect.

.. note::

   Some Android builds ship a driver that claims CDC-ACM. On those, the browser
   cannot take the interface and the connect fails with a "busy" message naming
   the cause. A web page cannot work around this. Use the **WebSocket bridge**
   from a machine with the board attached, or the desktop app.

WebSocket bridge
----------------

Connects to a flight controller through the local **MAVLink-over-WebSocket
bridge**: SITL, a replayed session, or a serial/demo source served from the
desktop tooling. Pick **WebSocket**, enter the bridge URL (default
``ws://127.0.0.1:14550``) and connect. The desktop app also offers **UDP
(direct)** and **TCP (direct)** for a SITL or telemetry endpoint without a
bridge.

Demo mode
---------

**Demo (Copter)** or **Demo (Plane)** loads the built-in mock vehicle. No
hardware is needed, and you can explore every part of the app. See
:doc:`introduction`.

After connecting
----------------

Once connected, the header shows the vehicle type, firmware version and a live
link indicator, and the parameter table syncs. You land on **Status & Info**.
Its **Vehicle actions** card holds the three bench buttons: **Sync
Parameters**, **Reboot** and **Flash Firmware**. From here, go to
:doc:`guided-setup` for a fresh vehicle, or open any tab.

When nothing ever answers
~~~~~~~~~~~~~~~~~~~~~~~~~

If the port opens and no heartbeat arrives, check the baud rate and that you
picked the MAVLink port (see the two-port note above). A booting board can take
several seconds to send its first heartbeat.

A board running **Betaflight** never sends one, because it does not speak
MAVLink. The app does not try to detect this, since silence has many ordinary
causes. If you know the board runs Betaflight, open the Betaflight sub-tab on
:doc:`first-time-setup/flashing-firmware`. It reads the board over MSP and puts
it into DFU.

When it answers, but not as ArduPilot
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~

A board running **PX4** sends heartbeats this app cannot use, and says so:
*"PX4 is not currently supported."* The board is connected and talking, but
the app cannot configure it. To run ArduPilot, flash it from the Flash tab and
reconnect. Any other autopilot type is reported by its MAVLink id.

If the link drops
~~~~~~~~~~~~~~~~~

If the link drops mid-sync (for example, a board that watchdog-resets during
the parameter download), the app keeps the parameters it already read behind a
**link lost** banner. They are marked as no longer live, and nothing can be
written while disconnected. On reconnect the download resumes where it stopped.
It keeps retrying while the board comes back, so a resetting board still ends
with a complete table. You do not lose data when the link drops.
