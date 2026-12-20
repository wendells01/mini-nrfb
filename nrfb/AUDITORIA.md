# Auditoria NRFB V0.05 · V1.7

## Evidência e escopo

Referência da [Hacked Edition](https://github.com/fernandofatech/uv5r-mini-hacked/tree/f3c0b71) em f3c0b71, 839 commits alcançáveis. Comparação com [Open UV-5R Mini](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/tree/e57a9af) em e57a9af. Ancestral comum e89fffe. São 74 commits exclusivos da Hacked e 19 exclusivos da main original. O diff do ancestral até a Hacked contém 361 arquivos. Análise dirigida do histórico, código, documentação e relatos relevantes, sem revisão manual de cada linha de cada revisão.

A Hacked trouxe vigia tripla e prioridade em 3a8317b, listas e tela econômica em 93b32ba e regiões em f3c0b71. Mantivemos essas alterações, Fast Scan, histórico, CHIRP, PT-BR, ajustes, FM e Bluetooth. Não mesclamos mudanças posteriores exclusivas do upstream, entre elas limites opcionais do scan, backlight e novas tentativas de calibração do PLL em CW NRFB (e558481, 05be0b4). Estas últimas merecem validação separada. O instalador deriva de site/static/js/instalar-mini.js e site/src/instalar-navegador.md. Reutiliza as bibliotecas em web/lib e o patch original sem modificações.

O [site da Hacked](https://mini.moretes.com/instalar/) indica testes na V0.05. Os resultados de outras versões e unidades são mistos. [#51](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/51) relata erro 0x88 e recuperação malsucedida, [#142](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/142) trata da 1.0.26, [#148](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/148) questiona a verificação do modo UPDATE e [#158](https://github.com/MegaTheLEGEND/Open-UV5R-Mini/issues/158) relata erro E9 na flash externa e perda de comunicação após conseguir inicializar. Não inferimos causa comum nem compatibilidade a partir do Radio ID ou da etiqueta.

## Eletrônica e frequências

[Notas de engenharia](../docs/RE-NOTES.md) e [variante](../src/variant/nrfb.c). JieLi AC695N (BR23, pi32v2). A marcação FD6818 em placa documentada e a interface de registradores compatível com BK4819 sustentam o driver usado. Não confirmamos a marcação desta unidade. Os valores NRFB do driver vêm em parte da V0.04. Não se deve usar o pacote V0.04 para V0.05.

- [radio.h](../src/radio/radio.h) permite 18–660 e 840–1300 MHz em passos internos de 10 Hz, com lacuna e limite de armazenamento abaixo de 1000 MHz nos registros de oito dígitos. Preservamos a cobertura de sintonia existente. Não há curva de sensibilidade desta placa que justifique ampliar ou declarar toda a faixa utilizável.
- [radio.c](../src/radio/radio.c) comuta o caminho VHF abaixo de 300 MHz e UHF a partir de 300 MHz. O caminho 400–520 MHz reaproveitado em frequências muito mais altas pode apresentar grandes perdas. As chaves de RF, casamento, filtros, ganho, antena e rejeição a imagens limitam a recepção. O teste em 170,190 MHz confirmou a frequência solicitada ao driver e os sinais VHF. Não mediu SINAD nem ouviu uma repetidora.
- Não há caminho de PA selecionado em 108–136 ou 200–300 MHz. Os limites de [calib.c](../src/store/calib.c) saturam o índice da tabela. Reutilizar o último valor não prova potência, eficiência, temperatura nem pureza espectral. Na 0.6.2-rc1, o alvo mini-nrfb05 inclui as duas faixas de TX publicadas pela [Baofeng](https://www.baofengradio.com/products/5r-mini?variant=41980998975568), 136–174 MHz e 400–480 MHz inclusive. A [Miklor](https://www.miklor.com/COM/Review_UV5R_Mini.php) também lista essas faixas. As medições dela não discriminam 170,190 MHz ou a revisão NRFB V0.05. O proprietário relata TX nessa frequência com o original. A declaração do modelo e o relato não medem temperatura, potência nem pureza espectral deste firmware.
- [txlock.c](../src/radio/txlock.c) verifica a frequência efetiva após split ou deslocamento. A 0.6.2-rc1 dispensa seleção de perfil. A região gravada não restringe nem amplia as duas faixas. Trava geral, canais RX, modulação, potência e calibração continuam verificados. Uma mudança de frequência por aplicativo durante TX é bloqueada para evitar reaproveitar a polarização e o caminho de RF de outra frequência. Isso restringe correções Doppler durante a transmissão. A 0.6.1-rc1 e o alvo nrfb herdado mantêm a trava regional.
- Em 170,190 MHz a linha VHF usa índice 13. Os testes de PTT com calibração sintética verificam offsets 0x1D e 0x9D, potência alta e baixa. As bordas são limites da portadora. Respeite a largura de emissão e a autorização do serviço.
- A potência e os temporizadores originais foram mantidos. Não localizamos corte térmico explícito por sensor. Timeout de TX não mede temperatura. A voz agora recusa também bias 0xFF, como CW. Pode haver recusa adicional se o rádio realmente usar esse byte como ajuste válido. Não substitui uma auditoria integral da calibração.

## Memória e instalação

Flash interna de 1 MiB. Mapeamento XIP em 0x01E00000, entrada 0x01E00100. Em [map.h](../src/module/map.h), layout 4 com core, sistema de até 311296 bytes, apps, diário e setores auxiliares. O arquivo flash.bin começa na flash em 0x1000, a aplicação em 0x4100. Todos os intervalos seguintes excluem o extremo superior.
O [validador](../web/lib/ufw.js) limita diferenças na área da aplicação a 0x4100–0x7BE4C e dois campos de quatro bytes em 0x4000 e 0x4020. O marcador do atualizador próprio declara 0xA000–0x7B000 e 0xF9000–0xFD000. O segundo intervalo é a exceção do loader na VM. Preservar PRCT fora da aplicação, inclusive 0x7C000–0x95000 e registro em 0x94FE0. VM começa em 0x95000, deslocada 4 KiB em relação ao NRF. Tipo 2 não diferencia as duas versões NRFB. A seleção V0.05 usa SHA-256 específico, patch e loader 1.1.2 e validações de layout e CRC.

SPI externa de 2 MiB. Canais até 0x7FFF, VFO em 0x8000, ajustes em 0x9000, DTMF em 0xA000 e zonas em 0xC000. Calibração 0xF000–0xF220 somente leitura. Área externa de estágio de patch distinta em 0xC9000–0x100000. O JSON do CPS não é dump completo. Consulte [extflash.c](../src/driver/extflash.c) e [cps.js](../web/lib/cps.js). A restauração de canais relê os blocos alterados. O firmware só tem o resultado do loader, sem releitura integral pelo assistente.

Use o [procedimento de recuperação](../README.md). O seletor incorpora até 100 releases anteriores compatíveis e verificadas quando existirem. Não tente substituir a imagem no meio de uma transferência. Se o cabo não responde, a recuperação de bancada descrita em [TESTING](../docs/TESTING.md) para outro hardware não é garantia para este. Não há escrita física realizada neste trabalho.

## Verificação

Compilador pi32v2-23.1.6-2 verificado, SDK JieLi fdc018d. Builds mini-nrfb05 normal e debug. Boot normal e entrada em UPDATE testados em emulação pi32v2. O teste txguard_host.py executa separadamente o caminho regional legado e o novo caminho NRFB. make check incluindo os exemplos WebAssembly com ferramenta publicada por Moretes. Avisos herdados de sinal em app.c e conversão de endereço no host. Testes adicionais reproduzíveis na raiz:

    python3 tests/txguard_host.py
    python3 nrfb/profiles.py  # legado
    node nrfb/test.mjs
    node nrfb/wizard.mjs
    python3 tests/chirp_host.py --chirp /caminho/para/chirp

Driver CHIRP 02f1341 em simulação por cabo, cabo com BT e fila BT. Protocolos seriais com mocks de interrupção, retomada em loader, erro 0x88 e limites. O teste do assistente substitui a montagem da imagem. Não executamos empacotamento e sessão completos com UFW proprietário. Checks que exigem stock permanecem pendentes. SHA-256 detecta corrupção em relação ao manifesto e não substitui uma assinatura independente.

Antes de confiar no aparelho, testar a identificação visual, comunicação CPS, integridade e persistência dos canais, modo UPDATE, inicialização e retorno à fábrica em unidade de bancada. Comparar Fast Scan, listas, prioridade, vigia A/B/C, histórico, idioma, Bluetooth e CHIRP após reinicialização. Medir sensibilidade e rejeição com gerador calibrado, inclusive em 170,190 MHz. Validar frequência efetiva, bloqueios, potência, corrente, harmônicos, espúrios, desvio e temperatura em carga apropriada e condições autorizadas. Não provocar falhas de alimentação no aparelho de uso diário.
