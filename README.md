# UV-5R Mini · NRFB V0.05 · hardware V1.7

[Instalador experimental](https://wendells01.github.io/mini-nrfb/) · [Versões e SHA-256](https://github.com/wendells01/mini-nrfb/releases) · [Auditoria e testes](nrfb/AUDITORIA.md)

Derivado da [Hacked Edition de PU2TQF](https://github.com/fernandofatech/uv5r-mini-hacked) e de [Open UV-5R Mini](https://github.com/MegaTheLEGEND/Open-UV5R-Mini). [Licença MIT com Commons Clause e crédito obrigatório](LICENSE.md). Venda proibida. [Bibliotecas e licenças](docs/THIRD-PARTY.md). [Manual da base](README-base.md), que também descreve outras variantes.

## 0.6.2-rc1 · TX direto

A versão para NRFB V0.05 permite TX em **136–174 MHz e 400–480 MHz**, conforme a [especificação da Baofeng](https://www.baofengradio.com/products/5r-mini?variant=41980998975568). 170,190 MHz está incluída. Não há seleção de perfil. A indicação FAIXAS TX substitui a escolha de região. A trava geral de TX e canais somente RX continuam valendo. Confira a frequência de entrada da repetidora, que pode diferir da saída. Use somente frequências e potências autorizadas.

Compile com `make mini-nrfb05 TOOLCHAIN=/caminho/llvm/bin` após preparar o SDK como no [workflow](.github/workflows/hx-ci.yml). O alvo herdado `make nrfb` continua regional. A versão anterior 0.6.1-rc1 permanece disponível com limites regionais.

**Sem validação física desta versão.** A instalação pode inutilizar o aparelho. Nunca grave o BIN diretamente. Não use arquivos V0.04, NRF, nem arquivos de outro hardware. A versão de fábrica importa mesmo depois de instalar outra versão.

## Instalação e recuperação

1. Confira 5RMINI NRFB ao ligar segurando 8. Confira V0.05 e V1.7 em Radio Info original. Se não souber a versão original, pare. Use Chrome ou Edge em computador com Web Serial, bateria carregada e cabo de programação confiável. Feche CHIRP e outros programas seriais.
2. Em modo normal, salve o JSON, confira o arquivo no assistente e guarde uma cópia fora do computador. O CSV é complementar. O JSON não inclui a calibração nem a memória completa.
3. No mesmo aparelho, selecione NRFB V0.05, prepare a imagem e confira os resultados. A montagem usa o original stock-nrfb-v0.05-hw1.7.ufw e o patch 1.1.2 de [MM9PDY](web/vendor/mm9pdy/LICENSE.md). O navegador confere os arquivos. O original não é distribuído aqui.
4. Se optar por instalar, desligue, segure PTT-A e =, ligue e solte em UPDATE. Use Gravar e aguarde o resultado sem interromper a alimentação. Verifique versão, recepção, leitura de canais e persistência após reinício. O retorno do loader não comprova cada byte.
5. Em falha, salve o log e aguarde a sessão terminar. Com o mesmo cabo e imagem, siga o procedimento do loader do [projeto base](https://mini.moretes.com/instalar/). Após a falha confirmada, religue sem teclas se ficou no loader, mesmo com tela apagada, e repita a mesma operação. Mantenha a aba e o backup. Se a aplicação ainda inicia, entre em UPDATE novamente.
6. Para retornar à fábrica, abra o JSON anterior na seção de restauração, sem escrever canais, confirme a variante e use a opção de fábrica. O arquivo é o original com loader de recuperação. Se o loader não responder ou o erro persistir, pare e procure assistência. Não use firmware de outra variante nem apague a flash. A recuperação por cabo não é garantida.

O CI compila em pushes e PRs. Tags como v0.6.2-rc1 publicam pré-releases e a página após os testes. Cada release retém o BIN e SHA256SUMS. O assistente oferece a versão atual, versões anteriores compatíveis quando disponíveis e o retorno de fábrica. Consulte a auditoria para o uso de versões arquivadas.

## Central do rádio

- [CPS](https://wendells01.github.io/mini-nrfb/#cps) edita canais, tons e desvios, importa e exporta CSV do CHIRP e aceita o JSON do assistente. A gravação exige a base lida do rádio ou um backup que confira com ele. A tabela de TX corresponde à 0.6.2.
- [Apps](https://wendells01.github.io/mini-nrfb/#apps) pesquisa o catálogo de [UV-5R-Mini-Apps](https://github.com/MegaTheLEGEND/UV-5R-Mini-Apps/tree/86e2c0260cab7d8a792dc350905717cb95f79715) e consulta os módulos via Web Serial. Os 56 apps da revisão 86e2c02 compilaram com as fontes desta versão. CALC e ANTENNA passaram por abertura, teclas e saída no emulador com o BIN NRFB 0.6.2. Alguns apps requerem modificação física. A instalação usa o gerenciador externo do Moretes, cujo catálogo pode mudar. Não aceite atualizações de sistema por lá se quiser manter o fork.
- [Abertura](https://wendells01.github.io/mini-nrfb/#boot) lê e salva a imagem atual e aceita uma foto ou um BIN RGB565 de 32 KiB. O envio verifica o conteúdo anterior e relê o resultado. Desative a tela padrão da edição em MENU 0 7 1 5 para ver a imagem.
- [Restaurar](https://wendells01.github.io/mini-nrfb/#recuperar) reúne o retorno à fábrica e a restauração de canais.

Para publicar somente a página, execute HX CI manualmente na main. O workflow usa as releases já publicadas e verifica SHA-256 antes de montar o índice. Para o teste de interface, sirva build/pages na porta 18766, com Playwright e Chromium disponíveis, e rode `node nrfb/portal.test.mjs`. O teste substitui a porta serial por uma simulação.
