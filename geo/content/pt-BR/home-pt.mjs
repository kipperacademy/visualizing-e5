const model = 'https://huggingface.co/intfloat/multilingual-e5-small'
const report = 'https://arxiv.org/html/2402.05672v1'
const repository = 'https://github.com/kipperacademy/visualizing-e5#readme'

export default {
  title: 'Busca semântica com o E5 multilíngue | E5 Lab · Kipper Academy',
  description:
    'Veja como o E5 Lab compara uma pergunta em inglês com uma resposta em espanhol. Explore os vetores, teste a busca e descubra o que muda com o treinamento.',
  h1: 'Como o E5 encontra uma resposta em outro idioma?',
  summary:
    'No E5 Lab da Kipper Academy, você vê como o Multilingual E5 Small compara textos pelo significado. O mesmo codificador de 12 camadas transforma a pergunta e cada trecho, separadamente, em vetores de 384 números. Esses vetores, chamados de embeddings, permitem ordenar os trechos por semelhança com a pergunta, mesmo sem palavras em comum.',
  sections: [
    {
      id: 'example',
      heading: 'Uma pergunta em inglês, uma resposta em espanhol',
      html: `
        <p>A interface do laboratório está em inglês. Abra a <a href="/?mode=pretrain#content">lição de pré-treinamento</a> e observe o primeiro par:</p>
        <ul>
          <li>Pergunta: <span lang="en">Why is the sky blue?</span> (Por que o céu é azul?)</li>
          <li>Trecho esperado: <span lang="es">La atmósfera dispersa más la luz azul que la roja.</span> (A atmosfera espalha mais a luz azul do que a vermelha.)</li>
        </ul>
        <p>Em <strong lang="en">Compare vectors</strong>, leia a primeira linha da matriz. Cada coluna mostra a similaridade de cosseno entre o vetor da pergunta e o de um dos quatro trechos. O primeiro trecho explica a cor do céu. Ele recebeu a maior pontuação? A diagonal indica os pares esperados, não necessariamente os vencedores.</p>
        <p>Em <strong lang="en">Update weights</strong>, clique em <strong lang="en">Apply update</strong> e volte à matriz. Compare a pontuação do primeiro trecho com a do segundo, que fala do pôr do sol. A diferença aumentou ou diminuiu?</p>`,
    },
    {
      id: 'inference',
      heading: 'Como testar a busca com seus próprios textos',
      html: `
        <p>Na <a href="/?mode=inference#content">inferência</a>, o modelo ordena os trechos que você fornece, sem gerar uma nova resposta nem alterar os pesos. Uma pontuação alta indica semelhança, não a probabilidade de a resposta estar correta.</p>
        <p><strong>Não envie dados sensíveis.</strong> Ao executar a inferência online, você envia a pergunta e os trechos ao servidor do E5 Lab. Ele executa o modelo e devolve ao navegador os textos, os vetores e as pontuações. Para processar os textos no seu computador, siga as <a href="${repository}">instruções de instalação local</a>.</p>
        <ol>
          <li>Em <strong lang="en">Query</strong>, digite a pergunta. Em <strong lang="en">Passages</strong>, insira de um a quatro trechos. Cada campo aceita até 300 caracteres.</li>
          <li>Clique em <strong lang="en">Run inference</strong> e avance até <strong lang="en">Rank results</strong>. Traduza apenas o trecho que ficou em primeiro lugar e repita a busca. A ordem mudou?</li>
        </ol>
        <p>O laboratório acrescenta os prefixos <code>query:</code> e <code>passage:</code> automaticamente. Cada texto deve caber em 64 tokens, contando o prefixo e os tokens especiais. Esse limite é da visualização. A <a href="${model}">ficha do modelo intfloat/multilingual-e5-small</a> descreve o corte em 512 tokens e alerta que o desempenho varia entre os idiomas.</p>`,
    },
    {
      id: 'comparison',
      heading: 'O que muda entre o artigo e o laboratório?',
      html: `
        <p>No <a href="${report}">estudo de Wang e colaboradores</a>, a versão pequena partiu do MiniLM multilíngue. Os autores usaram cerca de 1 bilhão de pares no pré-treinamento e 1,6 milhão de pares rotulados no ajuste fino. Os exercícios do E5 Lab ilustram o método, sem reproduzir esse treinamento.</p>
        <p>Nas lições de <strong lang="en">Training</strong>, o pré-treinamento e o <a href="/?mode=finetune#content">ajuste fino</a> começam de forma independente com o E5 Small já treinado. Cada lição usa quatro pares e altera apenas uma cópia da 12ª camada, sem afetar a inferência. Na versão online, o navegador solicita os cálculos ao servidor indicando a lição e o número de atualizações. No ajuste fino, veja como uma resposta errada, mas parecida com a certa, disputa a primeira posição.</p>
        <p>Já o <a href="/?mode=full#content">treinamento do zero</a> (<span lang="en">Full training</span>) reaproveita o tokenizador, mas começa com pesos aleatórios. O treino atualiza as 12 camadas e as tabelas de embeddings. Na versão online, você escolhe a taxa de aprendizado e o servidor treina com oito pares de exemplo em 20 lotes de quatro. É possível rever os cálculos, mas não salvar os pesos. A versão local permite treinar por mais tempo, salvar e reutilizar o modelo.</p>`,
    },
  ],
  sources: [
    { label: 'Multilingual E5 Small: ficha do modelo', url: model },
    { label: 'Wang e colaboradores: relatório técnico do E5 multilíngue, seção 2 e apêndice A', url: report },
    { label: 'E5 Lab: código-fonte e instruções para execução local', url: repository },
  ],
}
