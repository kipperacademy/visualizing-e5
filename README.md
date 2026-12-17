# E5 Lab · Kipper Academy

Como um mecanismo de busca encontra uma resposta em espanhol para uma pergunta em inglês, mesmo quando os dois textos não têm palavras em comum?

O **E5 Lab** é um laboratório interativo para entender como um modelo de *embeddings* aprende a comparar textos pelo significado. Você acompanha uma pergunta e um trecho de texto desde a entrada no modelo até a comparação entre dois vetores de 384 números. Depois, pode alterar os pesos do modelo e observar o que muda.

**[Abrir o E5 Lab online](https://labs.e5.kipperacademy.com.br)** · Na versão web, o servidor executa o modelo. Em **Inference**, a pergunta e os trechos são enviados ao servidor. **Não envie dados pessoais ou confidenciais.** Para processar os textos no seu computador, [execute o laboratório localmente](#como-executar-localmente).

Na web, **Training** permite aplicar atualizações guiadas. Em **Full training**, cada execução começa com pesos aleatórios e treina 20 lotes sobre 8 pares de exemplo. O servidor devolve os cálculos e descarta os pesos. O player revisita essas operações sem refazer o treino. Para baixar datasets, treinar por mais tempo, salvar e reutilizar pesos, use a versão local.

Na versão local, o laboratório executa o [Multilingual E5 Small](https://huggingface.co/intfloat/multilingual-e5-small) na CPU do seu computador. As visualizações mostram valores calculados pelo próprio modelo. Em **Full training**, você treina um novo encoder do zero. Em **Training**, duas lições guiadas explicam as etapas descritas na seção 2 do artigo [Multilingual E5 Text Embeddings: A Technical Report](https://arxiv.org/pdf/2402.05672v1).

<!-- Publicar os links abaixo somente após verificar os quatro guias na versão correspondente em produção. -->
## Guias em inglês

- [Inferência](https://labs.e5.kipperacademy.com.br/inference/): como o E5 ordena trechos em idiomas diferentes sem gerar uma resposta?
- [Treinamento guiado](https://labs.e5.kipperacademy.com.br/training/): o que muda entre o pré-treinamento e o ajuste fino?
- [Treinamento do zero](https://labs.e5.kipperacademy.com.br/full-training/): quais pesos mudam e o que você pode salvar localmente?
- [Metodologia](https://labs.e5.kipperacademy.com.br/methodology/): em que os experimentos do laboratório diferem do estudo original?

## O que você vai entender

- **Como o texto vira números.** Veja como os prefixos `query:` e `passage:` indicam o papel de cada texto, como o tokenizador o divide em partes e como cada parte recebe um identificador.
- **Como o contexto muda a representação de uma palavra.** Escolha um token e observe a quais outros tokens ele dá mais atenção em cada uma das 12 camadas do Transformer.
- **Como o modelo resume um texto inteiro em um vetor.** Acompanhe a média dos vetores dos tokens válidos (*mean pooling*) e a normalização que deixa o vetor final com comprimento 1.
- **Como funciona a busca semântica.** Descubra como a similaridade de cosseno permite ordenar trechos pela proximidade com uma pergunta. Uma pontuação de `0,90` não significa 90% de chance de a resposta estar correta.
- **Como o modelo aprende com os erros.** Veja como outros trechos do lote competem com a resposta esperada, como a função de perda (*loss*) mede o erro e como os gradientes orientam a atualização dos pesos.
- **Qual é a diferença entre treinamento e inferência.** No treinamento, você altera os pesos. Na inferência, o modelo usa o que já aprendeu para ordenar os trechos que você forneceu, sem gerar uma resposta nova.

## Como executar localmente

Você precisa de [uv](https://docs.astral.sh/uv/) e [Node.js](https://nodejs.org/) 22.12 ou superior com npm. Na raiz do projeto, execute:

```sh
./start
```

Abra **[http://127.0.0.1:8000](http://127.0.0.1:8000)**. Na primeira execução, o script instala as dependências e baixa os pesos do modelo (cerca de 470 MB) e o tokenizador. Os textos que você digita são processados localmente. Para encerrar, pressione `Ctrl+C` no terminal.

## Full training · treine do zero

1. Abra **Full training** e clique em **Baixar dataset** no conjunto desejado. Para começar com pares em inglês e português, escolha **Global Voices**. O download é verificado por SHA-256 e fica em `.e5-lab/data/`. Marque os conjuntos que deseja misturar.
2. Comece com 4 pares por lote e taxa de aprendizado `0,0001`. **Initialize model** cria novos pesos e monta o primeiro lote. Usamos a arquitetura e o tokenizador do E5 Small, mas **nenhum peso pré-treinado**. São 117.505.920 parâmetros treináveis, incluindo as tabelas de embeddings e as 12 camadas do Transformer. Usamos a média dos tokens válidos em vez da projeção do primeiro token (`BertPooler`), por isso essa projeção não faz parte do encoder treinado.
3. Clique em **Next step** para calcular cada operação. Inspecione os textos e tokens, os vetores, a perda, os gradientes por camada e o valor de um peso antes e depois de aplicar SGD. Revisitar uma etapa concluída no menu não desfaz nem repete a atualização.
4. **Train 1 batch** termina o lote em andamento ou treina o próximo se o atual já terminou. **Auto-play** executa as operações de verdade. Escolha de **0,5× a 8×** para acompanhar as etapas ou **Max** para treinar lotes inteiros sem esperar entre eles. Escolha também quantas atualizações fazer ou vá até o fim da época. **Pause** deixa a operação em curso terminar.
5. **Save model** cria um arquivo `.safetensors` de aproximadamente 470 MB em `.e5-lab/models/`. Use **Saved models → Inference** para experimentar a busca ou **Download** para copiar o arquivo. Você também pode alternar entre o modelo salvo e o E5 original no seletor de **Inference**.

### Como ler a loss

Para cada pergunta, só a passagem do mesmo par é marcada como positiva. O modelo divide os cossenos pela temperatura de `0,01` e aplica *softmax*. A perda de cada pergunta é `−ln(probabilidade da passagem positiva)`. A média dessas perdas é a **InfoNCE** do lote. Com quatro candidatos de mesma pontuação, a probabilidade é 1/4 e a perda é `ln(4) ≈ 1,3863`. Tente encontrar uma pergunta que tenha ficado abaixo desse valor.

O gráfico registra a perda calculada **antes** de cada atualização concluída. Passe o mouse ou use as setas sobre o gráfico para ler uma medida específica. A linha roxa mostra a perda de cada lote e a verde mostra a média móvel das últimas **10, 25, 50 ou 100 atualizações**. Escolha a janela no seletor ao lado do gráfico. No começo, a média usa apenas os lotes já concluídos. A curva pode subir entre lotes: os exemplos mudam e há *dropout* de 10%. Uma perda baixa não garante boa busca em textos novos.

### Velocidade de treino

**Max** inicia o lote seguinte assim que o anterior termina, sem o intervalo das explicações. A tela mostra as atualizações e os pares por segundo nas últimas dez atualizações. A velocidade depende da CPU, dos comprimentos dos textos e do tamanho do lote. Compare **pares por segundo**, não apenas lotes por segundo, se mudar o tamanho do lote.

No treino completo, o gradiente da tabela de palavras é esparso. O PyTorch soma as contribuições de cada token repetido e só precisa atualizar as linhas dos tokens usados no lote. Isso evita materializar um gradiente de cerca de 384 MB cheio de zeros. A tabela continua treinável por inteiro e o arquivo salvo contém todos os pesos.

### Como continuar depois

Há um treino em memória por servidor local. Mudar de tela ou recarregar a página interrompe o player, mas não apaga o treino. **Salve antes de encerrar o servidor ou de escolher New run → End run.** Os arquivos já salvos não são apagados.

Sem um treino ativo, escolha **Saved models → Resume**. O arquivo guarda os pesos, a configuração, a semente e o histórico. O SGD não usa momento. A retomada segue a partir da última atualização concluída; um lote salvo pela metade é refeito. Para usar o arquivo em outra instalação deste laboratório, coloque-o em `.e5-lab/models/` e reabra a tela. Para continuar treinando, baixe os mesmos datasets. Para fazer inferência, basta o arquivo e o tokenizador que o laboratório já utiliza.

### Dados e limites do experimento

| Conjunto | Pares de treino | O que forma um par |
| --- | ---: | --- |
| [Global Voices](https://huggingface.co/datasets/sentence-transformers/parallel-sentences) | 71.489 | Inglês → português |
| [Tatoeba](https://huggingface.co/datasets/sentence-transformers/parallel-sentences) | 179.702 | Inglês → espanhol |
| [SQuAD 1.1](https://rajpurkar.github.io/SQuAD-explorer/) | 87.599 | Pergunta → parágrafo em inglês |
| [AllNLI](https://huggingface.co/datasets/sentence-transformers/all-nli) | 314.315 | Premissa → hipótese implicada, em inglês |

Os pares selecionados são embaralhados a cada época. Só lotes completos entram no cálculo. O laboratório trunca os textos de treino em 64 tokens, portanto um parágrafo longo pode perder o trecho que contém a resposta. O tempo de uma época depende do conjunto, do tamanho do lote e da CPU. Comece com poucas atualizações.

**Full training** usa InfoNCE com negativos do próprio lote. Os quatro conjuntos são opções públicas para estudar o método, não a mistura de dados do artigo. Os autores partiram do MiniLM multilíngue, não de pesos aleatórios. Este experimento não inclui a etapa de destilação nem promete a qualidade do E5 publicado.

## Roteiro das lições guiadas

### 1. Pré-treinamento: o modelo escolheu o trecho esperado?

Em **Training → Pre-training**, acompanhe o primeiro par:

> **Pergunta:** Why is the sky blue?  
> **Trecho esperado:** La atmósfera dispersa más la luz azul que la roja.

Avance até **Compare vectors**. Na primeira linha da matriz, procure a maior pontuação. Ela está na diagonal? A diagonal marca os pares que queremos aproximar, não necessariamente os que o modelo considera mais próximos.

Em **Compute loss**, observe como a temperatura de `0,01` amplifica pequenas diferenças entre as pontuações. Depois, em **Update weights**, clique em **Apply update** algumas vezes e volte à matriz. Compare a posição do trecho esperado antes e depois das atualizações.

### 2. Ajuste fino: como distinguir respostas parecidas?

Em **Training → Fine-tuning**, escolha uma pergunta e compare dois trechos incorretos. O modelo seleciona o mais parecido com a pergunta como *negativo difícil*. Na matriz, a coluna **H** mostra o negativo escolhido para cada linha.

Em **Combine losses**, compare as probabilidades do E5 com as do modelo professor. O professor lê a pergunta e o trecho juntos, enquanto o E5 os codifica separadamente. Quando o professor discorda do rótulo, como isso afeta a perda?

### 3. Inferência: a busca funciona em outro idioma?

Em **Inference**, escreva uma pergunta e de um a quatro trechos. Antes de executar, tente prever qual ficará em primeiro lugar. Depois, traduza apenas esse trecho para outro idioma e repita a busca. A pontuação mudou? E a ordem dos resultados?

Use `←` e `→` para navegar, **Learn more** para ver a matemática de cada etapa e **Technical report** para consultar a metodologia do artigo. Em **Training** e **Inference**, **Auto-play** avança apenas a explicação. Em **Full training**, ele executa atualizações dos pesos na versão local e apenas reproduz os cálculos na versão web.

## O que muda em relação ao artigo

O objetivo é tornar uma atualização de pesos observável, não repetir o treinamento em escala industrial.

| Etapa | Artigo | Lições de Training |
| --- | --- | --- |
| Pré-treinamento | Cerca de 1 bilhão de pares com supervisão fraca, lotes de 32 mil pares e 30 mil passos | Quatro pares didáticos. Para cada pergunta, os outros três trechos são negativos na perda contrastiva InfoNCE. |
| Ajuste fino | Cerca de 1,6 milhão de pares rotulados, negativos difíceis e destilação de conhecimento | Quatro pares rotulados e um negativo difícil por pergunta. A perda combina InfoNCE e divergência KL em partes iguais. |
| Atualização dos pesos | O pré-treinamento parte do MiniLM multilíngue e o ajuste fino continua a partir do resultado anterior. | Cada etapa começa de forma independente com o E5 Small já treinado. Apenas a camada 12 muda, por até 12 passos de SGD com taxa de aprendizado `0,001` e *dropout* desativado. |

Nas lições de **Training**, as atualizações acontecem em uma cópia temporária da última camada. Reiniciar a lição, recarregar a página ou trocar de etapa descarta essas alterações. Elas não afetam o treino completo nem os modelos disponíveis em **Inference**.

Para facilitar a leitura das matrizes de atenção, o laboratório limita cada entrada a 64 tokens, incluindo o prefixo e os tokens especiais. O modelo suporta até 512.

## Para explorar o código

- [`engine.py`](engine.py): tokenização, atenção, média dos vetores, normalização, seleção de negativos, cálculo da perda e atualização dos pesos com PyTorch. A visualização mostra a média das 12 cabeças de atenção de cada camada.
- [`corpora.py`](corpora.py): catálogo, download, verificação e leitura dos conjuntos públicos.
- [`full_training.py`](full_training.py): inicialização, embaralhamento, operações de treino, salvamento e retomada. [`src/FullTraining.tsx`](src/FullTraining.tsx) controla o player e [`src/TrainingTrace.tsx`](src/TrainingTrace.tsx) exibe os cálculos e o gráfico.
- [`examples.json`](examples.json): pares criados para as lições, não extraídos dos conjuntos de dados do artigo.
- [`teacher.json`](teacher.json): pontuações pré-calculadas pelo [professor multilíngue mMARCO](https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1). Se alterar os exemplos de ajuste fino, execute `uv run python prepare_teacher.py` para recalculá-las. A primeira execução baixa o modelo professor.
- [`app.py`](app.py): API local em FastAPI. [`src/`](src/): interface em React, diagramas e explicações de cada passo.

Para desenvolver, execute `uv run python app.py` em um terminal e `npm ci && npm run dev` em outro. O Vite encaminha as requisições de `/api` para a porta 8000. Use `npm run build` para gerar a interface de produção e `uv run pytest -q` para testar a integração com o modelo real.
