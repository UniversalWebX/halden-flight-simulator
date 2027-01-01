// Runs before the game in the Windows app
window.HALDEN_APP = 'windows'; delete window.webkitSpeechRecognition; window.webkitSpeechRecognition = undefined; // the app has no speech service of its own; recordings go to our server when it offers that
addEventListener('DOMContentLoaded', () => { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Quit'; b.onclick = () => window.close(); document.querySelector('.top nav').append(b); });
