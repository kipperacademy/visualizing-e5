const model = {
  label: 'Multilingual E5 Small: Base architecture and tokenizer',
  url: 'https://huggingface.co/intfloat/multilingual-e5-small',
}
const lab = {
  label: 'Kipper Academy’s E5 Lab: Local setup, datasets and checkpoints',
  url: 'https://github.com/kipperacademy/visualizing-e5',
}
const report = {
  label: 'Wang et al. (2024), Multilingual E5 Text Embeddings: A Technical Report',
  url: 'https://arxiv.org/html/2402.05672v1',
}

export default {
  title: 'Training an E5 encoder from random weights | E5 Lab',
  description: 'Inspect a 20-batch training run from scratch. See which weights change, what hosted replay preserves and how to save and resume a model locally.',
  h1: 'What changes during Full training, and what can you save?',
  summary: 'Full training reuses the Multilingual E5 Small tokenizer and encoder architecture, but starts with random weights. All 12 transformer layers and the embedding tables are trainable. The hosted lab returns calculations for replay and discards the weights. The local lab lets you save and resume a model.',
  sections: [
    {
      id: 'random-initialization',
      heading: 'The same token IDs, new meanings to learn',
      html: `<p>The <a href="${model.url}">E5 Small tokenizer</a> still maps each text fragment to the same ID. But the row of numbers that ID selects in the word embedding table starts from scratch, not from the released model. Only rows for tokens in a batch get word embedding updates from that batch.</p>
        <p>“Full” describes which weights can change. The <a href="/training/">guided lessons</a> update just the final layer. Neither experiment reproduces <a href="${report.url}">the paper</a>, which started the small model from multilingual MiniLM and included supervised fine-tuning with a teacher.</p>`,
    },
    {
      id: 'hosted-replay',
      heading: 'Hosted: why eight pairs produce 20 updates',
      html: `<p>Choose a learning rate and select <strong>Train 20 batches</strong>. The server shuffles eight public example pairs and processes them in batches of four. That makes two batches per pass through the data. Ten passes give 20 batches, with one weight update per batch.</p>
        <p>For each question, the paired passage competes with the other three. The InfoNCE loss penalizes low probability on the paired passage. Backpropagation computes how each weight affects that loss. Stochastic gradient descent (SGD) uses those gradients and the learning rate to adjust the weights.</p>
        <p>The server completes the run before playback begins. Replay the first update and compare the sample weight before and after SGD. Rewinding revisits the calculations; it neither retrains the model nor restores a checkpoint for inference.</p>`,
    },
    {
      id: 'reading-loss',
      heading: 'How should you read the loss chart?',
      html: `<p>If all four passages tie, each gets probability ¼. The loss for that query is the negative natural log of ¼, about 1.386. The chart shows the batch average <em>before</em> each update. Two adjacent points measure different batches, not the same examples before and after a single update.</p>
        <p>Shuffling changes the competing passages, and 10% dropout randomly switches off some activations during training. Loss can rise between batches. Even a low loss on eight repeated pairs says little about retrieval on new questions.</p>`,
    },
    {
      id: 'local-checkpoints',
      heading: 'Local: train longer and keep the weights',
      html: `<p>Follow the <a href="${lab.url}">official repository’s setup instructions</a>. Download a public dataset such as Global Voices, choose the batch size and learning rate, then initialize the model. Here <strong>Auto-play</strong> performs real updates on your CPU, not a replay. Training texts are truncated to 64 tokens, so long passages can lose the answer.</p>
        <p>Before stopping the local server, choose <strong>Save model</strong>. The resulting <code>.safetensors</code> checkpoint in <code>.e5-lab/models/</code> contains the weights, settings, random seed and loss history. Use it for <a href="/inference/">Inference</a> or resume training with the same datasets from the last completed update.</p>`,
    },
  ],
  sources: [model, lab, report],
}
