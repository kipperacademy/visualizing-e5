# E5 Lab · Material de divulgação da Kipper Academy

**Rascunhos, não publicados.** Antes de publicar o [README do projeto](../../../README.md) ou divulgar os materiais, o responsável pela versão (K) deve confirmar a implantação correspondente. Abra cada guia em produção: exija HTTP 200, texto do tema indicado sem JavaScript, URL canônica correta e navegação funcional. Se algum guia faltar, retire o link da publicação ou aguarde a implantação.

- **GitHub:** após autorização e publicação, conferir os links na branch padrão do [repositório público](https://github.com/kipperacademy/visualizing-e5). Verificar ou configurar o campo **Website** com `https://labs.e5.kipperacademy.com.br/`.
- **Academy:** o responsável pelo site deve publicar os textos aprovados e testar os links no HTML público da aula e do curso. Registrar data, origem e destino verificados.

## Textos para a Academy

**[Aula de embeddings e atenção](https://www.kipperacademy.com.br/cursos-de-programacao/llms-agentes/embeddings-atencao) · após explicar a similaridade de cosseno:**

> Qual trecho responde a “Why is the sky blue?”: “La atmósfera dispersa más la luz azul que la roja.” ou “The sky looks blue in this photo.”? Antes de abrir o [guia de inferência do E5 Lab](https://labs.e5.kipperacademy.com.br/inference/), faça sua aposta. Teste os dois trechos em **Inference**. O que pesou mais na sua escolha: repetir palavras ou explicar a causa? Compare com a ordem do modelo.

**[Página do curso](https://www.kipperacademy.com.br/cursos-de-programacao/llms-agentes) · junto à aula de embeddings na ementa:**

> Prática: uma pergunta em inglês, uma explicação em espanhol. Descubra [como o E5 compara os textos](https://labs.e5.kipperacademy.com.br/inference/) e [como o treinamento muda essa comparação](https://labs.e5.kipperacademy.com.br/training/). Guias e interface em inglês.

## Atividade para educadores · duas rodadas

Use **Inference** com os pesos originais de `intfloat/multilingual-e5-small`. Na web, os textos vão ao servidor. Use apenas os exemplos públicos abaixo. Para processá-los no seu computador, siga as [instruções locais](../../../README.md#como-executar-localmente).

| Campo | Rodada 1 | Rodada 2 |
| --- | --- | --- |
| Query | Why is the sky blue? | Mesma pergunta |
| P1 | La atmósfera dispersa más la luz azul que la roja. | The atmosphere scatters blue light more than red light. |
| P2 | The sky looks blue in this photo. | Mesmo trecho |

1. Copie a pergunta e os dois trechos da primeira rodada para os campos correspondentes e remova o terceiro trecho. Não digite `query:` nem `passage:`: o laboratório acrescenta os prefixos.
2. Peça uma justificativa antes de clicar em **Run inference**. Em **Rank results**, anote a posição e o cosseno de cada trecho.
3. Clique em **Edit texts**, troque apenas P1 e repita. A pontuação de P1 mudou? E a ordem dos trechos? P1 explica a causa; P2 só descreve a foto. Esse é o critério de leitura, não uma previsão do ranking. Um par traduzido não mede o desempenho geral por idioma.

## Vídeo · Por que o céu é azul? Uma busca em dois idiomas com o E5 Lab

**Roteiro e transcrição da narração proposta.** Grave as duas rodadas acima. Mostre os valores reais, inclusive se a ordem contrariar a previsão. Antes de publicar, descreva o resultado observado também em áudio, ajuste a transcrição, sincronize as [legendas em português](demonstracao.pt-BR.vtt) e confira os tempos dos capítulos no corte final.

### Capítulos e leituras para a descrição do YouTube

- 00:00 — [Qual trecho responde à pergunta?](https://labs.e5.kipperacademy.com.br/inference/)
- 00:21 — [Como comparar vetores sem treinar o modelo](https://labs.e5.kipperacademy.com.br/inference/)
- 00:44 — [Como ler a ordem dos resultados](https://labs.e5.kipperacademy.com.br/inference/)
- 01:04 — [O que a tradução permite concluir](https://labs.e5.kipperacademy.com.br/methodology/)

### 00:00 · Mostrar a pergunta e os dois trechos da primeira rodada

> Por que o céu é azul? No E5 Lab da Kipper Academy, vou perguntar em inglês: “Why is the sky blue?” O primeiro trecho explica em espanhol que a atmosfera espalha mais a luz azul do que a vermelha. O segundo diz em inglês que o céu parece azul na foto. Qual você escolheria?

### 00:21 · Mostrar Inference, executar e avançar até Compare vectors

> Na versão online, o servidor recebe os textos. Use só exemplos públicos. Em Inference, clico em Run inference. O E5 Small usa a mesma rede para transformar cada texto em um vetor de 384 números. Ele compara esses vetores sem mudar os pesos do modelo.

### 00:44 · Abrir Rank results e destacar P1 e P2

> Em Rank results, o maior cosseno vem primeiro. Essa pontuação mede semelhança, não a chance de acerto. Veja se o primeiro colocado explica a cor do céu ou se apenas repete palavras da pergunta. O modelo ordena os trechos que fornecemos. Não escreve uma resposta.

### 01:04 · Voltar por Edit texts, traduzir P1 e comparar as duas listas

> Agora traduzo só o primeiro trecho para o inglês e repito a busca. Compare a pontuação e a posição dele nas duas rodadas. A ordem mudou? Mesmo que não tenha mudado, vale conferir os números. Um exemplo não basta para dizer em qual idioma o modelo funciona melhor.

## LinkedIn ou descrição curta do YouTube

> Uma frase repete “sky” e “blue”. A outra explica o fenômeno em espanhol. Qual delas você mostraria a quem perguntou “Why is the sky blue?” Experimente a [busca multilíngue no E5 Lab da Kipper Academy](https://labs.e5.kipperacademy.com.br/inference/) e compare a ordem antes e depois de traduzir a explicação. [Veja os limites do experimento](https://labs.e5.kipperacademy.com.br/methodology/).

## Convite a uma discussão sobre busca multilíngue

Apenas em conversas pertinentes, se as regras permitirem. Quem representa a Academy deve declarar o vínculo. Sugestão para a equipe:

> Somos da Kipper Academy. Na nossa atividade, um trecho compartilha palavras com a pergunta e outro explica a causa em outro idioma. Que controle vocês usariam para separar o efeito da tradução do efeito da escolha de palavras? Se testarem a [atividade de inferência](https://labs.e5.kipperacademy.com.br/inference/), queremos ouvir também os casos em que o modelo errou.

Registre publicações da Academy e da equipe como próprias. Conte referências independentes separadamente, com URL, data e contexto verificáveis. Não peça endossos nem replique a mensagem em massa.
