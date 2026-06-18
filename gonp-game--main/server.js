const http      = require('http');
const fs        = require('fs');
const WebSocket = require('ws');

var CONFIG = {
    largura:       800,
    altura:        600,
    alturaPaddle:  100,
    larguraPaddle: 15,
    tamanhoBola:   12,
    velocidadeMax: 12
};

var jogo = {
    bola: {
        x:           CONFIG.largura  / 2,
        y:           CONFIG.altura   / 2,
        velocidadeX: 4,
        velocidadeY: 3
    },
    jogador1: { y: (CONFIG.altura / 2) - (CONFIG.alturaPaddle / 2), pontos: 0 },
    jogador2: { y: (CONFIG.altura / 2) - (CONFIG.alturaPaddle / 2), pontos: 0 }
};

var clientes    = [];
var contadorId  = 0;
var jogoAtivo   = false;
var intervalo   = null;

var servidor = http.createServer(function(req, res) {
    var pasta = __dirname;

    if (req.url === '/' || req.url === '/index.html') {
        fs.readFile(pasta + '/index.html', function(erro, conteudo) {
            if (erro) { res.writeHead(500); res.end('Erro ao carregar index.html'); return; }
            res.writeHeader(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(conteudo);
        });
    } else if (req.url === '/game.js') {
        fs.readFile(pasta + '/game.js', function(erro, conteudo) {
            if (erro) { res.writeHead(500); res.end('Erro ao carregar game.js'); return; }
            res.writeHeader(200, { 'Content-Type': 'application/javascript' });
            res.end(conteudo);
        });
    } else {
        res.writeHead(404);
        res.end('Página não encontrada');
    }
});

var servidorWS = new WebSocket.Server({ server: servidor });

function reiniciarBola() {
    jogo.bola.x           = CONFIG.largura  / 2;
    jogo.bola.y           = CONFIG.altura   / 2;
    jogo.bola.velocidadeX = (Math.random() > 0.5 ? 1 : -1) * 4;
    jogo.bola.velocidadeY = (Math.random() > 0.5 ? 1 : -1) * 3;
}

function limitar(valor, minimo, maximo) {
    return Math.max(minimo, Math.min(maximo, valor));
}

function jogadoresConectados() {
    return clientes.filter(function(c) { return c.jogador > 0; }).length;
}

function iniciarJogo() {
    if (intervalo) return;
    console.log('\x1b[32m%s\x1b[0m', 'Dois jogadores conectados! Jogo iniciado.');
    jogoAtivo = true;
    intervalo = setInterval(atualizarJogo, 1000 / 60);
}

function pararJogo() {
    if (intervalo) {
        clearInterval(intervalo);
        intervalo = null;
    }
    jogoAtivo = false;
    reiniciarBola();
    jogo.jogador1.pontos = 0;
    jogo.jogador2.pontos = 0;
    jogo.jogador1.y = (CONFIG.altura / 2) - (CONFIG.alturaPaddle / 2);
    jogo.jogador2.y = (CONFIG.altura / 2) - (CONFIG.alturaPaddle / 2);
    console.log('\x1b[33m%s\x1b[0m', 'Jogo pausado. Aguardando jogadores...');
}

function finalizarJogo(vencedor) {
    if (intervalo) {
        clearInterval(intervalo);
        intervalo = null;
    }
    jogoAtivo = false;
    
    broadcast(JSON.stringify({ tipo: 'fim', vencedor: vencedor }));

    setTimeout(function() {
        jogo.jogador1.pontos = 0;
        jogo.jogador2.pontos = 0;
        reiniciarBola();
        
        if (jogadoresConectados() === 2) {
            iniciarJogo();
            broadcast(JSON.stringify({ tipo: 'iniciar' }));
        }
    }, 5000);
}

function broadcast(mensagem) {
    clientes.forEach(function(cliente) {
        if (cliente.ws.readyState === WebSocket.OPEN) {
            cliente.ws.send(mensagem);
        }
    });
}

function atualizarJogo() {
    var bola = jogo.bola;
    var p1   = jogo.jogador1;
    var p2   = jogo.jogador2;

    bola.x += bola.velocidadeX;
    bola.y += bola.velocidadeY;

    if (bola.y <= 0) {
        bola.y = 0;
        bola.velocidadeY = Math.abs(bola.velocidadeY);
    }
    if (bola.y + CONFIG.tamanhoBola >= CONFIG.altura) {
        bola.y = CONFIG.altura - CONFIG.tamanhoBola;
        bola.velocidadeY = -Math.abs(bola.velocidadeY);
    }

    var bolaEsquerda = bola.x;
    var bolaDireita  = bola.x + CONFIG.tamanhoBola;
    var bolaTopo     = bola.y;
    var bolaBaixo    = bola.y + CONFIG.tamanhoBola;

    var tocouP1 = bolaEsquerda <= 30 && bolaEsquerda >= 10 &&
                  bolaBaixo >= p1.y && bolaTopo <= p1.y + CONFIG.alturaPaddle &&
                  bola.velocidadeX < 0;

    if (tocouP1) {
        bola.velocidadeX = limitar(Math.abs(bola.velocidadeX) + 0.3, 0, CONFIG.velocidadeMax);
    }

    var tocouP2 = bolaDireita >= CONFIG.largura - 30 && bolaDireita <= CONFIG.largura - 10 &&
                  bolaBaixo >= p2.y && bolaTopo <= p2.y + CONFIG.alturaPaddle &&
                  bola.velocidadeX > 0;

    if (tocouP2) {
        bola.velocidadeX = -limitar(Math.abs(bola.velocidadeX) + 0.3, 0, CONFIG.velocidadeMax);
    }

    if (bola.x < -CONFIG.tamanhoBola) {
        p2.pontos++;
        console.log('\x1b[31m%s\x1b[0m', 'GOL! Jogador 2 marcou! Placar: ' + p1.pontos + ' x ' + p2.pontos);
        
        if (p2.pontos >= 10) {
            finalizarJogo(2);
        } else {
            reiniciarBola();
        }
    }

    if (bola.x > CONFIG.largura + CONFIG.tamanhoBola) {
        p1.pontos++;
        console.log('\x1b[32m%s\x1b[0m', 'GOL! Jogador 1 marcou! Placar: ' + p1.pontos + ' x ' + p2.pontos);
        
        if (p1.pontos >= 10) {
            finalizarJogo(1);
        } else {
            reiniciarBola();
        }
    }

    broadcast(JSON.stringify({ tipo: 'estado', jogo: jogo, config: CONFIG }));
}

servidorWS.on('connection', function(ws) {
    contadorId++;
    var meuId = contadorId;

    var jogadoresAtivos = jogadoresConectados();
    var qualJogador     = jogadoresAtivos < 2 ? jogadoresAtivos + 1 : 0;

    clientes.push({ id: meuId, ws: ws, jogador: qualJogador });

    console.log('\x1b[36m%s\x1b[0m', 'Cliente #' + meuId + ' conectado como Jogador ' + qualJogador);

    ws.send(JSON.stringify({ tipo: 'identificacao', jogador: qualJogador }));

    if (!jogoAtivo) {
        broadcast(JSON.stringify({ tipo: 'aguardando', jogadores: jogadoresConectados() }));
    }

    if (qualJogador === 2) {
        iniciarJogo();
        broadcast(JSON.stringify({ tipo: 'iniciar' }));
    }

    ws.on('message', function(mensagem) {
        try {
            var dados = JSON.parse(mensagem);
            if (dados.tipo === 'mover') {
                var novaY = limitar(dados.y, 0, CONFIG.altura - CONFIG.alturaPaddle);
                if (qualJogador === 1) jogo.jogador1.y = novaY;
                if (qualJogador === 2) jogo.jogador2.y = novaY;
            }
        } catch (e) {
            console.log('Erro ao processar mensagem:', e);
        }
    });

    ws.on('close', function() {
        clientes = clientes.filter(function(c) { return c.id !== meuId; });
        console.log('\x1b[33m%s\x1b[0m', 'Cliente #' + meuId + ' saiu. Conectados: ' + clientes.length);

        if (qualJogador === 1 || qualJogador === 2) {
            pararJogo();
            broadcast(JSON.stringify({ tipo: 'aguardando', jogadores: jogadoresConectados() }));
        }
    });
});

servidor.listen(3000, function() {
    console.log('\x1b[32m%s\x1b[0m', '====================================');
    console.log('\x1b[32m%s\x1b[0m', '  Servidor Pong rodando!');
    console.log('\x1b[32m%s\x1b[0m', '  Acesse: http://localhost:3000');
    console.log('\x1b[32m%s\x1b[0m', '====================================');
});