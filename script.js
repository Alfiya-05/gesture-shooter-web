const video = document.getElementById("video");
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

canvas.width = 800;
canvas.height = 600;

let crosshairX = 400;
let crosshairY = 300;

const hands = new Hands({
locateFile: (file) => {
return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
}
});

hands.setOptions({
maxNumHands:1,
minDetectionConfidence:0.7,
minTrackingConfidence:0.7
});

hands.onResults(results => {

ctx.clearRect(0,0,canvas.width,canvas.height);

if(results.multiHandLandmarks){

let hand = results.multiHandLandmarks[0];

let index = hand[8];

crosshairX = index.x * canvas.width;
crosshairY = index.y * canvas.height;

}

drawCrosshair();

});

function drawCrosshair(){

ctx.strokeStyle="red";

ctx.beginPath();
ctx.arc(crosshairX,crosshairY,15,0,Math.PI*2);
ctx.stroke();

}

const camera = new Camera(video, {
onFrame: async () => {
await hands.send({image: video});
},
width:640,
height:480
});

camera.start();