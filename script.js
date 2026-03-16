import {
HandLandmarker,
FilesetResolver
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0";

const video=document.getElementById("video")
const canvas=document.getElementById("canvas")
const ctx=canvas.getContext("2d")

canvas.width=800
canvas.height=600

let crosshairX=400
let crosshairY=300

let enemies=[]
let particles=[]

let score=0
let shootCooldown=0

const AIM_SMOOTH=0.4
const AIM_ASSIST=140

class Enemy{

constructor(){
this.spawn()
}

spawn(){

const edge=Math.floor(Math.random()*4)

if(edge===0){
this.x=Math.random()*800
this.y=-20
}

else if(edge===1){
this.x=820
this.y=Math.random()*600
}

else if(edge===2){
this.x=Math.random()*800
this.y=620
}

else{
this.x=-20
this.y=Math.random()*600
}

let angle=Math.atan2(300-this.y,400-this.x)

this.vx=Math.cos(angle)*2
this.vy=Math.sin(angle)*2

this.radius=20
}

update(){
this.x+=this.vx
this.y+=this.vy
}

draw(){

ctx.beginPath()
ctx.arc(this.x,this.y,this.radius,0,Math.PI*2)
ctx.strokeStyle="red"
ctx.lineWidth=3
ctx.stroke()

}

}

class Particle{

constructor(x,y){

this.x=x
this.y=y

this.vx=(Math.random()-0.5)*8
this.vy=(Math.random()-0.5)*8

this.life=30

}

update(){

this.x+=this.vx
this.y+=this.vy
this.life--

}

draw(){

ctx.fillStyle="orange"
ctx.fillRect(this.x,this.y,4,4)

}

}

function spawnEnemies(){

while(enemies.length<4){
enemies.push(new Enemy())
}

}

function drawCrosshair(){

ctx.strokeStyle="yellow"

ctx.beginPath()
ctx.arc(crosshairX,crosshairY,15,0,Math.PI*2)
ctx.stroke()

}

function findClosestEnemy(){

let best=null
let bestDist=AIM_ASSIST

for(let e of enemies){

let d=Math.hypot(e.x-crosshairX,e.y-crosshairY)

if(d<bestDist){

bestDist=d
best=e

}

}

return best

}

function explode(x,y){

for(let i=0;i<25;i++){

particles.push(new Particle(x,y))

}

}

function shoot(){

let target=findClosestEnemy()

if(target){

score+=10

explode(target.x,target.y)

enemies.splice(enemies.indexOf(target),1)

}

}

function isPistolGesture(hand){

let indexTip=hand[8]
let indexPip=hand[6]

let middleTip=hand[12]
let middlePip=hand[10]

let ringTip=hand[16]
let ringPip=hand[14]

let pinkyTip=hand[20]
let pinkyPip=hand[18]

let thumbTip=hand[4]
let thumbIp=hand[3]

let indexExtended=indexTip.y < indexPip.y

let middleFolded=middleTip.y > middlePip.y
let ringFolded=ringTip.y > ringPip.y
let pinkyFolded=pinkyTip.y > pinkyPip.y

let thumbUp=thumbTip.y < thumbIp.y

return indexExtended && middleFolded && ringFolded && pinkyFolded && thumbUp

}

async function setupHandTracking(){

const vision=await FilesetResolver.forVisionTasks(
"https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm"
)

const handLandmarker=await HandLandmarker.createFromOptions(vision,{

baseOptions:{
modelAssetPath:
"https://storage.googleapis.com/mediapipe-assets/hand_landmarker.task"
},

runningMode:"VIDEO",
numHands:1

})

navigator.mediaDevices.getUserMedia({video:true}).then(stream=>{
video.srcObject=stream
})

video.addEventListener("loadeddata",()=>{

detectHands()

})

async function detectHands(){

ctx.save()
ctx.scale(-1,1)
ctx.drawImage(video,-canvas.width,0,canvas.width,canvas.height)
ctx.restore()

spawnEnemies()

const results=handLandmarker.detectForVideo(video,performance.now())

if(results.landmarks.length>0){

const hand=results.landmarks[0]

let targetX=(1-hand[8].x)*canvas.width
let targetY=hand[8].y*canvas.height

crosshairX+=(targetX-crosshairX)*AIM_SMOOTH
crosshairY+=(targetY-crosshairY)*AIM_SMOOTH

let best=findClosestEnemy()

if(best){

crosshairX+=(best.x-crosshairX)*0.15
crosshairY+=(best.y-crosshairY)*0.15

}

if(isPistolGesture(hand) && shootCooldown<=0){

shoot()
shootCooldown=20

}

}

if(shootCooldown>0) shootCooldown--

for(let e of enemies){

e.update()
e.draw()

}

for(let p of particles){

p.update()
p.draw()

}

particles=particles.filter(p=>p.life>0)

drawCrosshair()

ctx.fillStyle="white"
ctx.font="24px Arial"
ctx.fillText("Score: "+score,20,30)

requestAnimationFrame(detectHands)

}

}

setupHandTracking()