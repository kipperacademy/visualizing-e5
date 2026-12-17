const report = {
  label: 'Wang et al. (2024), Multilingual E5 Text Embeddings: A Technical Report, §2, Tables 1–2 and Appendix A',
  url: 'https://arxiv.org/html/2402.05672v1',
}
const model = {
  label: 'intfloat/multilingual-e5-small model card',
  url: 'https://huggingface.co/intfloat/multilingual-e5-small',
}
const teacher = {
  label: 'mMARCO multilingual cross-encoder model card',
  url: 'https://huggingface.co/cross-encoder/mmarco-mMiniLMv2-L12-H384-v1',
}
const lab = {
  label: 'Kipper Academy’s E5 Lab: Source code, training data and setup',
  url: 'https://github.com/kipperacademy/visualizing-e5',
}

export default {
  title: 'Multilingual E5 methodology: The paper vs. E5 Lab',
  description: 'Compare Wang et al.’s training recipe with guided lessons and Full training in E5 Lab, from starting weights and batch sizes to what a loss curve can show.',
  h1: 'How does E5 Lab differ from the Multilingual E5 paper?',
  summary: 'Wang et al. trained the small model in two successive stages starting from multilingual MiniLM. E5 Lab isolates those stages in independent lessons using released weights. Full training starts from random weights instead. Neither lab exercise reproduces the original training run.',
  sections: [
    {
      id: 'comparison',
      heading: 'What starts each run, and what changes?',
      html: `<table>
          <caption>Multilingual E5 Small: research training and the three lab setups</caption>
          <thead>
            <tr><th scope="col">Run</th><th scope="col">Starting weights</th><th scope="col">Data and updates</th></tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row"><a href="${report.url}">Wang et al. (2024)</a></th>
              <td>Multilingual MiniLM for the small variant</td>
              <td>About 1 billion weakly supervised pairs for pre-training, with batches of 32K pairs for 30K steps. Fine-tuning continues from that result on about 1.6 million labeled pairs.</td>
            </tr>
            <tr>
              <th scope="row"><a href="/training/">Guided Training</a></th>
              <td>Fresh copy of <a href="${model.url}">released E5 Small</a> for each lesson</td>
              <td>Four illustrative pairs per lesson. Only layer 12 changes, for up to 12 temporary updates with dropout off.</td>
            </tr>
            <tr>
              <th scope="row"><a href="/full-training/">Hosted Full training</a></th>
              <td>Random</td>
              <td>Eight pairs in batches of four. Train all 12 layers and embedding tables for 20 updates, then discard the weights.</td>
            </tr>
            <tr>
              <th scope="row"><a href="/full-training/#local-checkpoints">Local Full training</a></th>
              <td>Random for a new run, or a saved local model to resume</td>
              <td>Downloaded public datasets. Train all layers and embedding tables for a duration you choose, with optional checkpoint saving.</td>
            </tr>
          </tbody>
        </table>`,
    },
    {
      id: 'training-signals',
      heading: 'Which training signals come from the paper?',
      html: `<p><a href="${report.url}">Wang et al., §2 and Tables 1–2</a> describe the two data mixtures. A link such as a title paired with its article gives a weak signal that the texts belong together. Pre-training uses other passages in the batch as negatives. Supervised fine-tuning adds labeled matches, hard negatives and knowledge distilled from a teacher. See Appendix A for training settings.</p>
        <p>The <a href="${lab.url}">lab implementation</a> makes those signals easy to separate. In guided fine-tuning, each question gets one extra wrong passage chosen from two candidates. The lab averages the loss for missing the labeled match and the penalty for disagreeing with a <a href="${teacher.url}">multilingual mMARCO teacher</a> that reads both texts together. The choice of teacher and the equal weighting are specific to the lab.</p>
        <p>Both versions of Full training use only competition within the batch, without a teacher or a second supervised stage. They reuse the tokenizer, not the learned E5 weights.</p>`,
    },
    {
      id: 'interpretation',
      heading: 'What can you conclude from a lower loss?',
      html: `<p>A lower loss on a fixed batch means the model fits that training objective better. A paired passage can gain probability without moving up a single rank. In Full training, even the competing passages can change from one update to the next.</p>
        <p>To test retrieval, use questions and passages that were not part of training. Decide which passage answers each question before looking at the ranking. <a href="/inference/">Inference</a> can compare the released model with a saved model locally, but it cannot use temporary guided updates or a hosted replay. A few examples are not a benchmark.</p>`,
    },
  ],
  sources: [report, model, teacher, lab],
}
