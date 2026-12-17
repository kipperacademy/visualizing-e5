const model = {
  label: 'Multilingual E5 Small model card',
  url: 'https://huggingface.co/intfloat/multilingual-e5-small',
}
const report = {
  label: 'Wang et al. (2024), Multilingual E5 Text Embeddings: A Technical Report',
  url: 'https://arxiv.org/html/2402.05672v1',
}
const lab = {
  label: 'Kipper Academy’s E5 Lab source and local setup',
  url: 'https://github.com/kipperacademy/visualizing-e5',
}

export default {
  title: 'E5 Lab: Multilingual embeddings in action | Kipper Academy',
  description: 'Follow an English question and a Spanish answer through Multilingual E5 Small. See how training changes the model and how inference ranks passages.',
  h1: 'How does E5 Lab match texts across languages?',
  summary: 'Kipper Academy’s E5 Lab is an interactive guide to intfloat/multilingual-e5-small. One shared 12-layer encoder turns a question and each candidate passage into separate 384-dimensional vectors called embeddings. Training changes the model’s weights. Inference ranks passages by vector similarity without changing those weights.',
  sections: [
    {
      id: 'worked-example',
      heading: 'An English question, a Spanish answer',
      html: `<p><strong>Question:</strong> <span lang="en">Why is the sky blue?</span></p>
        <p><strong>Paired passage:</strong> <span lang="es">La atmósfera dispersa más la luz azul que la roja.</span></p>
        <p>The passage says that the atmosphere scatters blue light more than red light. The two texts have no words in common, but their vectors can point in similar directions. The model can match them by meaning without translating the passage first.</p>
        <p>In the first <a href="/training/">pre-training example</a>, a passage about red sunsets also mentions blue light. In <strong>Compare vectors</strong>, check which passage scores higher for the sky question. The outlined cell marks the intended answer, not necessarily the winner. <a href="/methodology/#experiment">See the scores before and after one update</a>.</p>`,
    },
    {
      id: 'comparison',
      heading: 'What does the lab simplify?',
      html: `<p><a href="${report.url}">Wang et al.</a> started the small model from multilingual MiniLM and used about a billion pairs for pre-training. Each guided lesson instead starts from the <a href="${model.url}">released E5 Small model</a> and updates only layer 12 on four illustrative pairs.</p>
        <p>Hosted <a href="/full-training/">Full training</a> starts with random weights and trains all 12 layers and the embedding tables on eight pairs. Neither exercise reproduces the paper. <a href="/methodology/">Compare the starting weights, data and training methods</a>.</p>`,
    },
    {
      id: 'processing',
      heading: 'Where do the calculations run?',
      html: `<p>The hosted lab uses the E5 Lab server for guided examples, weight updates and Full training. Running <a href="/inference/">Inference</a> sends your question and candidate passages to that server. Do not submit sensitive text.</p>
        <p>To process inputs on your own computer, <a href="${lab.url}">run E5 Lab locally</a>. After setup, the local server runs the model on your CPU.</p>`,
    },
  ],
  sources: [model, report, lab],
}
