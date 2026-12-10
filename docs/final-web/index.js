const BAUD_RATE = 9600; // same as Arduino

let port, connectBtn; // serial port and button

let lightVal = 0; // light from Arduino
let tempVal = 0;  // temp from Arduino

let darkLimit = 600;  // same as Arduino
let nightLimit = 350; // same as Arduino
let coldLimit = 450;  // same as Arduino

let wasDark = 0; // 1 = already told me it's dark
let wasCold = 0; // 1 = already told me it's cold

function setup() {
  setupSerial(); // set up serial (below)
  createCanvas(windowWidth, windowHeight); // full window
  textFont("system-ui");
  textAlign(CENTER, CENTER);
}

function draw() {
  const portIsOpen = checkPort(); // is Arduino connected?
  if (!portIsOpen) return; // stop if not

  // read one line, like "700,485"
  let str = port.readUntil("\n");
  if (str.length > 0) {
    let arr = str.trim().split(","); // split at comma
    if (arr.length == 2) {
      lightVal = Number(arr[0]); // first number = light
      tempVal = Number(arr[1]);  // second number = temp
    }
  }

  let isNight = lightVal < nightLimit; // night, no reminder
  let isDark = lightVal < darkLimit && !isNight; // too dark?
  let isCold = tempVal < coldLimit;  // too cold?

  // dark: send one notification
  if (isDark && wasDark == 0) {
    sendNote("Your desk is getting dark. Turn on your lamp!");
    wasDark = 1;
  }
  if (!isDark) {
    wasDark = 0; // ready for next time
  }

  // cold: send one notification
  if (isCold && wasCold == 0) {
    sendNote("Your room is getting cold. Turn on the heater!");
    wasCold = 1;
  }
  if (!isCold) {
    wasCold = 0; // ready for next time
  }

  // about how warm it is (72F at 485, 67F at 450)
  let tempF = round(map(tempVal, 450, 485, 67, 72));

  background(245); // light gray

  // top message
  fill(40);
  textSize(40);
  textStyle(BOLD);
  if (isDark && isCold) {
    text("Turn on your lamp and heater", width / 2, 90);
  } else if (isDark) {
    text("Turn on your lamp", width / 2, 90);
  } else if (isCold) {
    text("Turn on the heater", width / 2, 90);
  } else if (isNight) {
    text("Good night", width / 2, 90);
  } else {
    text("Your desk is comfy", width / 2, 90);
  }

  let cardW = width / 2 - 60; // card width
  let cardH = height - 220;   // card height

  // light card: yellow when dark
  if (isDark) {
    fill(255, 205, 60);
  } else {
    fill(255);
  }
  stroke(210);
  rect(40, 160, cardW, cardH, 20);

  // temp card: blue when cold
  if (isCold) {
    fill(110, 170, 255);
  } else {
    fill(255);
  }
  rect(width / 2 + 20, 160, cardW, cardH, 20);

  noStroke();
  fill(40);

  // light card text
  textSize(26);
  textStyle(NORMAL);
  text("Desk light", 40 + cardW / 2, 210);
  textSize(72);
  textStyle(BOLD);
  text(lightVal, 40 + cardW / 2, 160 + cardH / 2);
  textSize(22);
  textStyle(NORMAL);
  if (isDark) {
    text("Too dark", 40 + cardW / 2, 160 + cardH - 50);
  } else if (isNight) {
    text("Night", 40 + cardW / 2, 160 + cardH - 50);
  } else {
    text("Bright enough", 40 + cardW / 2, 160 + cardH - 50);
  }

  // temp card text
  textSize(26);
  text("Room temp", width / 2 + 20 + cardW / 2, 210);
  textSize(72);
  textStyle(BOLD);
  text("~" + tempF + "°F", width / 2 + 20 + cardW / 2, 160 + cardH / 2);
  textSize(22);
  textStyle(NORMAL);
  if (isCold) {
    text("Too cold", width / 2 + 20 + cardW / 2, 160 + cardH - 50);
  } else {
    text("Warm enough", width / 2 + 20 + cardW / 2, 160 + cardH - 50);
  }
}

// pop up a Mac notification
function sendNote(msg) {
  if (Notification.permission == "granted") {
    new Notification("DeskBuddy", { body: msg });
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight); // fit new window size
}

// Three helper functions for the serial connection (from class).

function setupSerial() {
  port = createSerial();

  // open the port we used last time
  let usedPorts = usedSerialPorts();
  if (usedPorts.length > 0) {
    port.open(usedPorts[0], BAUD_RATE);
  }

  // connect button
  connectBtn = createButton("Connect to Arduino");
  connectBtn.position(5, 5);
  connectBtn.mouseClicked(onConnectButtonClicked);
}

function checkPort() {
  if (!port.opened()) {
    connectBtn.html("Connect to Arduino");
    background("gray");
    return false;
  } else {
    connectBtn.html("Disconnect");
    return true;
  }
}

function onConnectButtonClicked() {
  Notification.requestPermission(); // ask to show notifications
  if (!port.opened()) {
    port.open(BAUD_RATE); // open port
  } else {
    port.close(); // close port
  }
}
