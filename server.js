// Importando módulos necessários
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fs = require("fs");

// Criando app Express e servidor HTTP
const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Lendo o arquivo escudos.json (array de objetos com { url })
const escudos = JSON.parse(fs.readFileSync("data/escudos.json"));

// Servindo a pasta "public" (onde ficam os arquivos do cliente)
app.use(express.static("public"));

// Ranking dos jogadores e escudos individuais
const ranking = {};
const jogadorEscudos = {}; // Armazena o escudo atual de cada jogador

// Quando um cliente se conecta via socket
io.on("connection", (socket) => {
    console.log("Novo cliente conectado!");

    // Enviar escudo inicial para este jogador
    const escudoInicial = escudos[Math.floor(Math.random() * escudos.length)];
    jogadorEscudos[socket.id] = escudoInicial;
    socket.emit("escudo", escudoInicial);

    // Inicializa pontuação do jogador
    ranking[socket.id] = { pontos: 0, nome: null };
    io.emit("ranking", getRankingArray());

    // Recebe nome do usuário
    socket.on("set-username", (username) => {
        ranking[socket.id].nome = username;
        io.emit("ranking", getRankingArray());
    });

    // Recebe resposta do jogador
    socket.on("resposta", (resposta) => {
        const escudoJogador = jogadorEscudos[socket.id];
        if (!escudoJogador) return;

        if (isRespostaCorreta(resposta, escudoJogador)) {
            ranking[socket.id].pontos += 1;
            io.emit("ranking", getRankingArray());

            // Enviar novo escudo apenas para este jogador
            const novoEscudo = escudos[Math.floor(Math.random() * escudos.length)];
            jogadorEscudos[socket.id] = novoEscudo;
            socket.emit("novo-escudo", novoEscudo);
        }
    });

    // Evento quando o jogo do jogador acaba
    socket.on("game-ended", () => {
        console.log(`Jogo acabou para jogador: ${ranking[socket.id]?.nome || socket.id}`);
    });

    // Evento quando jogador solicita novo jogo
    socket.on("request-new-game", () => {
        console.log(`Novo jogo solicitado por: ${ranking[socket.id]?.nome || socket.id}`);

        // Resetar pontuação do jogador
        ranking[socket.id].pontos = 0;

        // Enviar novo escudo
        const novoEscudo = escudos[Math.floor(Math.random() * escudos.length)];
        jogadorEscudos[socket.id] = novoEscudo;
        socket.emit("escudo", novoEscudo);

        // Atualizar ranking
        io.emit("ranking", getRankingArray());
    });

    // Evento quando jogador sai do jogo
    socket.on("leave-game", () => {
        console.log(`Jogador saiu: ${ranking[socket.id]?.nome || socket.id}`);

        // Remover jogador do ranking temporariamente 
        // (mas manter socket ativo para possível retorno)
        delete jogadorEscudos[socket.id];
        ranking[socket.id] = { pontos: 0, nome: null };

        // Atualizar ranking
        io.emit("ranking", getRankingArray());
    });

    // Remove jogador do ranking ao desconectar
    socket.on("disconnect", () => {
        delete ranking[socket.id];
        delete jogadorEscudos[socket.id];
        io.emit("ranking", getRankingArray());
    });
});

// Função para normalizar string
function normalizar(str) {
    return str
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .trim();
}

// Função para verificar se resposta está correta
function isRespostaCorreta(resposta, escudo) {
    const respostaNorm = normalizar(resposta);
    const nomeNorm = normalizar(escudo.nome);
    if (respostaNorm === nomeNorm) return true;
    if (escudo.alternativas) {
        return escudo.alternativas.some(alt => respostaNorm === normalizar(alt));
    }
    return false;
}

// Função para transformar ranking em array ordenado
function getRankingArray() {
    return Object.entries(ranking)
        .map(([id, obj]) => ({
            jogador: id,
            pontos: obj.pontos,
            nome: obj.nome
        }))
        .sort((a, b) => b.pontos - a.pontos);
}

server.listen(3000, () => {
    console.log("Servidor rodando em http://localhost:3000");
});
