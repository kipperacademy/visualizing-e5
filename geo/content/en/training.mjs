const report = {
  label: 'Wang et al. (2024), §2: Pre-training and fine-tuning',
  url: 'https://arxiv.org/html/2402.05672v1',
}
const model = {
  label: 'intfloat/multilingual-e5-small: Starting checkpoint for both lessons',
  url: 'https://huggingface.co/intfloat/multilingual-e5-small',
}
const teacher = {
  label: 'Multilingual mMARCO cross-encoder used as the lab’s teacher',
  url: 'https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1',
}
const lab = {
  label: 'E5 Lab: Examples, teacher scores and training code',
  url: 'https://github.com/kipperacademy/visualizing-e5',
}

export default {
  title: 'Multilingual E5 pre-training and fine-tuning in eight steps | E5 Lab',
  description: 'Trace four pairs through the shared encoder, compare in-batch and hard negatives, and see how labels and a teacher guide a layer 12 update.',
  h1: 'How does E5 pre-training differ from fine-tuning?',
  summary: 'Pre-training teaches E5 to distinguish related texts from other texts in the same batch. Supervised fine-tuning adds explicit labels, difficult wrong answers and guidance from a teacher model. E5 Lab lets you inspect how each training signal changes the last layer of Multilingual E5 Small.',
  sections: [
    {
      id: 'starting-weights',
      heading: 'Why the two lessons start separately',
      html: `<p>In <a href="${report.url}">the paper</a>, pre-training comes first. A comment paired with its reply is an example of weak supervision: a useful clue that the texts belong together, not a verified match. Supervised fine-tuning continues from the pre-trained weights.</p>
        <p>To let you try either method first, each guided lesson starts independently from the same <a href="${model.url}">released checkpoint</a> (saved model weights) with its own four illustrative pairs. On the hosted site the server computes the lesson; in a local installation your CPU does the work.</p>`,
    },
    {
      id: 'training-steps',
      heading: 'Follow one batch through eight steps',
      html: `<ol>
          <li><strong>Overview.</strong> One encoder reads each query and passage separately. Sharing weights gives both sides the same coordinate system, and both sides contribute to the same weight update.</li>
          <li><strong>Build a batch</strong> or <strong>Mine negatives.</strong> Each query has one positive (its paired passage) and three in-batch negatives (the other passages). Fine-tuning adds one hard negative per query: the starting model picks the more similar of two wrong passages and keeps that choice fixed.</li>
          <li><strong>Tokenize text.</strong> The lab adds a role prefix, splits the text into pieces called tokens and looks up each token’s numeric ID.</li>
          <li><strong>Encode tokens.</strong> Across 12 layers, attention lets each token draw information from others in the same text. A query cannot see the passage at this stage.</li>
          <li><strong>Pool &amp; normalize.</strong> Average the token vectors, ignoring padding. Rescale the result to unit length to get one vector of 384 numbers per text.</li>
          <li><strong>Compare vectors.</strong> A dot product gives the cosine similarity for each query and passage. The matrix diagonal marks the intended pairs. In fine-tuning, column H holds the hard negative chosen for that row’s query.</li>
          <li><strong>Compute loss</strong> or <strong>Combine losses.</strong> Divide each row’s scores by a temperature of 0.01, then use softmax to turn them into probabilities that sum to one. InfoNCE averages the negative log probability of the intended passage across queries. Less probability on the match means a larger penalty. Fine-tuning also penalizes disagreement with the teacher.</li>
          <li><strong>Update weights.</strong> Backpropagation calculates a gradient: how the loss would change as each trainable weight changes. Stochastic gradient descent (SGD) subtracts 0.001 times that gradient from each weight in layer 12 only. The embedding tables and layers 1–11 stay fixed. Dropout is off, so the lesson does not randomly switch off activations.</li>
        </ol>`,
    },
    {
      id: 'distillation',
      heading: 'What if the teacher disagrees with the label?',
      html: `<p>In fine-tuning, select Q1, “What is the capital of Brazil?” In <strong>Combine losses</strong>, compare the Teacher column for P1 and P2. The label favors Brasília, but the <a href="${lab.url}">lab’s precomputed scores</a> give more weight to the passage about Rio de Janeiro, the former capital.</p>
        <p>The <a href="${teacher.url}">mMARCO teacher</a> is a cross-encoder: it reads the question and passage together. Training E5 to imitate its probability distribution is called distillation. KL divergence measures how much E5’s distribution differs from the teacher’s. The lab uses a 50/50 mix of InfoNCE and KL divergence. The teacher and the loss weights are teaching choices, not settings prescribed by the paper.</p>
        <p>Choose <strong>Apply update</strong>, then revisit the matrix. You can take up to 12 temporary steps. Resetting or switching stages discards them. Fitting four pairs does not establish better retrieval on new texts, and these updates never change <a href="/inference/">Inference</a>.</p>`,
    },
  ],
  sources: [report, model, teacher, lab],
}
