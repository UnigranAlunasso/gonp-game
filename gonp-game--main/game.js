const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusText = document.getElementById('status');
const pontos1 = document.getElementById('pontos1');
const pontos2 = document.getElementById('pontos2');

const ws = new WebSocket('ws://' + window.location.host);

let meuJogador = 0;
let estadoJogo = null;
let config = null;
let jogoIniciado = false;

ws.onopen = function() {
    statusText.innerText = "Conectado! Aguardando identificação...";
};

ws.onclose = function() {
    statusText.innerText = "Desconectado. Recarregue a página.";
    statusText.style.color = "#ff6b6b";
};

ws.onmessage = function(evento) {
    const dados = JSON.parse(evento.data);

    if (dados.tipo === 'identificacao') {
        meuJogador = dados.jogador;
        if (meuJogador === 1) {
            statusText.innerText = "Você é o Jogador 1 (Azul). Aguardando Jogador 2...";
            statusText.style.color = "#4da6ff";
        } else if (meuJogador === 2) {
            statusText.innerText = "Você é o Jogador 2 (Vermelho).";
            statusText.style.color = "#ff6b6b";
        } else {
            statusText.innerText = "Sala cheia. Você é espectador.";
            statusText.style.color = "#888";
        }
        desenharTela();
    }

    if (dados.tipo === 'aguardando') {
        jogoIniciado = false;
        statusText.innerText = "Aguardando o segundo jogador conectar...";
        statusText.style.color = "#888";
        desenharTela();
    }

    if (dados.tipo === 'iniciar') {
        jogoIniciado = true;
        statusText.innerText = "Jogo iniciado!";
        statusText.style.color = "#ffffff";
    }

    if (dados.tipo === 'estado') {
        if (!jogoIniciado) return;
        estadoJogo = dados.jogo;
        config = dados.config;
        pontos1.innerHTML = `J1 &nbsp; ${estadoJogo.jogador1.pontos}`;
        pontos2.innerHTML = `${estadoJogo.jogador2.pontos} &nbsp; J2`;
        desenhar();
    }
};

canvas.addEventListener('mousemove', function(e) {
    if (!jogoIniciado) return;
    if (meuJogador === 0 || !config) return;
    const rect = canvas.getBoundingClientRect();
    const mouseY = e.clientY - rect.top;
    const yEnviado = mouseY - (config.alturaPaddle / 2);
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ tipo: 'mover', y: yEnviado }));
    }
});

function desenharTela() {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 800, 600);

    ctx.fillStyle = '#ffffff';
    ctx.font = '20px Courier New';
    ctx.textAlign = 'center';

    if (meuJogador === 0) {
        ctx.fillText('Sala cheia. Você está assistindo.', 400, 300);
    } else {
        ctx.fillText('Aguardando o outro jogador...', 400, 280);
        ctx.fillStyle = '#888';
        ctx.font = '14px Courier New';
        ctx.fillText('O jogo começa quando os dois estiverem conectados', 400, 320);
    }
}

function desenhar() {
    if (!estadoJogo || !config) return;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, config.largura, config.altura);

    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    for (let i = 0; i < config.altura; i += 40) {
        ctx.fillRect((config.largura / 2) - 1, i + 10, 2, 18);
    }

    ctx.fillStyle = '#4da6ff';
    ctx.fillRect(15, estadoJogo.jogador1.y, config.larguraPaddle, config.alturaPaddle);

    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(config.largura - 15 - config.larguraPaddle, estadoJogo.jogador2.y, config.larguraPaddle, config.alturaPaddle);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    const centroX = estadoJogo.bola.x + (config.tamanhoBola / 2);
    const centroY = estadoJogo.bola.y + (config.tamanhoBola / 2);
    ctx.arc(centroX, centroY, config.tamanhoBola / 2, 0, Math.PI * 2);
    ctx.fill();
}