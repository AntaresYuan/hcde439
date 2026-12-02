// must match the baud rate in the Arduino sketch
const BAUD_RATE = 9600;
// how fast the plane moves when the joystick is pushed all the way
const MAX_SPEED = 10;
// ignore small joystick changes around the center (about 512)
const DEAD_ZONE = 60;

// serial port and connect button
let port, connectBtn;
// joystick x from the Arduino
let joyX = 512;
// joystick y
let joyY = 512;
// button value from the Arduino, 1 = not pressed
let buttonState = 1;

// where the plane is
let planeX, planeY;
// bullet x positions
let bulletX = [];
// bullet y positions
let bulletY = [];
// rock x positions
let rockX = [];
// rock y positions
let rockY = [];
// rock sizes
let rockSize = [];
// star x positions for the background
let starX = [];
// star y positions
let starY = [];
// counts frames until the next bullet
let fireTimer = 0;
// counts frames until the next rock
let rockTimer = 0;
// how many rocks were hit
let score = 0;
// true when a rock hits the plane
let gameOver = false;

// runs once
function setup() {
  // set up the serial port (below)
  setupSerial();
  // canvas the size of the browser window
  createCanvas(windowWidth, windowHeight);
  // put the plane in its start spot
  resetGame();
  // text style
  textFont("system-ui", 32);
  // make 80 stars
  for (let i = 0; i < 80; i++) {
    // random star x
    starX.push(random(width));
    // random star y
    starY.push(random(height));
  }
}

// runs over and over
function draw() {
  // check whether the port is open
  const portIsOpen = checkPort();
  // if not, stop here
  if (!portIsOpen) return;

  // read one line from the Arduino
  let str = port.readUntil("\n");
  // we got a line
  if (str.length > 0) {
    // split "x,y,button" on the commas
    let arr = str.trim().split(",");
    // only use full lines
    if (arr.length == 3) {
      // joystick x
      joyX = Number(arr[0]);
      // joystick y
      joyY = Number(arr[1]);
      // joystick button
      buttonState = Number(arr[2]);
    }
  }

  // dark space background
  background(10, 10, 40);
  // white stars
  fill(255);
  // no outline
  noStroke();
  // move and draw every star
  for (let i = 0; i < starY.length; i++) {
    // star falls slowly
    starY[i] = starY[i] + 1;
    // star left the bottom
    if (starY[i] > height) {
      // send it back to the top
      starY[i] = 0;
    }
    // small dot
    circle(starX[i], starY[i], 2);
  }

  // game over screen
  if (gameOver) {
    // white text
    fill(255);
    // center the text
    textAlign(CENTER, CENTER);
    // game over message
    text("Game Over! Score: " + score, width / 2, height / 2 - 30);
    // restart hint
    text("Click to restart", width / 2, height / 2 + 30);
    // stop here
    return;
  }

  // x speed starts at 0
  let speedX = 0;
  // y speed starts at 0
  let speedY = 0;
  // joystick pushed left or right
  if (abs(joyX - 512) > DEAD_ZONE) {
    // map joystick x to a speed
    speedX = map(joyX, 0, 1023, -MAX_SPEED, MAX_SPEED);
  }
  // joystick pushed up or down
  if (abs(joyY - 512) > DEAD_ZONE) {
    // map joystick y to a speed
    speedY = map(joyY, 0, 1023, -MAX_SPEED, MAX_SPEED);
  }
  // move the plane and keep it on the screen
  planeX = constrain(planeX + speedX, 20, width - 20);
  // keep the plane in the bottom half
  planeY = constrain(planeY + speedY, height / 2, height - 30);

  // shoot every 15 frames, or every 5 frames when the button is held
  let fireRate = 15;
  // button is held down
  if (buttonState == 0) {
    // shoot faster
    fireRate = 5;
  }
  // one more frame since the last bullet
  fireTimer = fireTimer + 1;
  // time to shoot
  if (fireTimer >= fireRate) {
    // new bullet at the nose of the plane
    bulletX.push(planeX);
    // bullet y
    bulletY.push(planeY - 30);
    // start counting again
    fireTimer = 0;
  }

  // one more frame since the last rock
  rockTimer = rockTimer + 1;
  // every 40 frames
  if (rockTimer >= 40) {
    // start counting again
    rockTimer = 0;
    // new rock at a random x
    rockX.push(random(30, width - 30));
    // start at the top
    rockY.push(-30);
    // random size
    rockSize.push(random(30, 70));
  }

  // move every bullet
  for (let i = 0; i < bulletY.length; i++) {
    // move the bullet up
    bulletY[i] = bulletY[i] - 12;
  }

  // check every rock
  for (let r = 0; r < rockY.length; r++) {
    // move the rock down
    rockY[r] = rockY[r] + 3;

    // rock hit the plane
    if (dist(rockX[r], rockY[r], planeX, planeY) < rockSize[r] / 2 + 20) {
      // game is over
      gameOver = true;
      // tell the Arduino: game over
      port.write([2]);
      // stop here
      return;
    }

    // check every bullet against this rock
    for (let b = 0; b < bulletY.length; b++) {
      // bullet is inside the rock
      if (dist(bulletX[b], bulletY[b], rockX[r], rockY[r]) < rockSize[r] / 2) {
        // add a point
        score = score + 1;
        // tell the Arduino: rock hit
        port.write([1]);
        // move the bullet far off the screen so it is gone
        bulletY[b] = -1000;
        // move the rock far off the screen so it is gone
        rockY[r] = height + 1000;
      }
    }
  }

  // yellow bullets
  fill(255, 220, 0);
  // no outline
  noStroke();
  // draw every bullet
  for (let i = 0; i < bulletY.length; i++) {
    // small rounded bar
    rect(bulletX[i] - 2, bulletY[i] - 8, 4, 16, 2);
  }

  // draw every rock
  for (let r = 0; r < rockY.length; r++) {
    // rock drawing (below)
    drawRock(rockX[r], rockY[r], rockSize[r]);
  }

  // plane drawing (below)
  drawPlane(planeX, planeY);

  // white text
  fill(255);
  // top right
  textAlign(RIGHT, TOP);
  // show the score
  text("Score: " + score, width - 20, 20);
}

// draw a fighter plane at x, y
function drawPlane(x, y) {
  // no outline
  noStroke();
  // orange flame that flickers
  fill(255, random(120, 200), 0);
  // flame under the tail
  triangle(x - 6, y + 22, x + 6, y + 22, x, y + 22 + random(10, 22));
  // dark blue wings
  fill(40, 90, 170);
  // left wing
  triangle(x, y - 5, x - 30, y + 15, x - 6, y + 15);
  // right wing
  triangle(x, y - 5, x + 30, y + 15, x + 6, y + 15);
  // left tail fin
  triangle(x - 6, y + 12, x - 14, y + 24, x - 4, y + 22);
  // right tail fin
  triangle(x + 6, y + 12, x + 14, y + 24, x + 4, y + 22);
  // light gray body
  fill(210, 220, 235);
  // pointed nose
  triangle(x, y - 32, x - 7, y - 10, x + 7, y - 10);
  // body from the nose to the tail
  rect(x - 7, y - 10, 14, 32, 3);
  // light blue cockpit
  fill(120, 210, 255);
  // cockpit window
  circle(x, y - 8, 8);
}

// draw a rock at x, y with size s
function drawRock(x, y, s) {
  // no outline
  noStroke();
  // brown gray rock
  fill(120, 105, 95);
  // main rock body
  circle(x, y, s);
  // lighter top left side
  fill(150, 135, 125);
  // highlight
  circle(x - s * 0.12, y - s * 0.12, s * 0.7);
  // dark craters
  fill(90, 78, 70);
  // big crater
  circle(x + s * 0.15, y - s * 0.1, s * 0.25);
  // small crater
  circle(x - s * 0.2, y + s * 0.18, s * 0.15);
  // tiny crater
  circle(x + s * 0.05, y + s * 0.25, s * 0.1);
}

// mouse click restarts the game
function mouseClicked() {
  // only when connected
  if (!port.opened()) return;
  // start over
  resetGame();
  // tell the Arduino: restart
  port.write([3]);
}

// put everything back to the start
function resetGame() {
  // plane in the bottom middle
  planeX = width / 2;
  // plane y
  planeY = height - 80;
  // clear bullet x
  bulletX = [];
  // clear bullet y
  bulletY = [];
  // reset the bullet timer
  fireTimer = 0;
  // reset the rock timer
  rockTimer = 0;
  // clear rock x
  rockX = [];
  // clear rock y
  rockY = [];
  // clear rock sizes
  rockSize = [];
  // score back to 0
  score = 0;
  // game is running
  gameOver = false;
}

// set up the serial port and the connect button
function setupSerial() {
  // make a serial port
  port = createSerial();
  // ports we used before
  let usedPorts = usedSerialPorts();
  // if there is one, open it
  if (usedPorts.length > 0) {
    // open the first one
    port.open(usedPorts[0], BAUD_RATE);
  }
  // connect button
  connectBtn = createButton("Connect to Arduino");
  // top left
  connectBtn.position(5, 5);
  // run onConnectButtonClicked when clicked
  connectBtn.mouseClicked(onConnectButtonClicked);
}

// check whether the port is open
function checkPort() {
  // port is closed
  if (!port.opened()) {
    // button says connect
    connectBtn.html("Connect to Arduino");
    // gray background
    background("gray");
    // not open
    return false;
  } else {
    // button says disconnect
    connectBtn.html("Disconnect");
    // open
    return true;
  }
}

// connect button was clicked
function onConnectButtonClicked() {
  // port is closed
  if (!port.opened()) {
    // open it
    port.open(BAUD_RATE);
  } else {
    // close it
    port.close();
  }
}
