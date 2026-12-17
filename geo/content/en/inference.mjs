const model = {
  label: 'Multilingual E5 Small model card: Retrieval examples, languages and limits',
  url: 'https://huggingface.co/intfloat/multilingual-e5-small',
}
const lab = {
  label: 'Kipper Academy’s E5 Lab: Local setup and inference code',
  url: 'https://github.com/kipperacademy/visualizing-e5',
}

export default {
  title: 'How Multilingual E5 ranks passages with cosine similarity | E5 Lab',
  description: 'Follow a question from tokenization to a ranked list. Learn the input limits and why a passage can score well without answering the question.',
  h1: 'How does Multilingual E5 rank candidate passages?',
  summary: 'At inference time, Multilingual E5 Small encodes the question and each passage separately, then ranks the passages by cosine similarity to the question. It retrieves from the texts you supply without generating an answer or updating the model’s weights.',
  sections: [
    {
      id: 'inference-inputs',
      heading: 'What can you submit?',
      html: `<p>Enter one question and one to four candidate passages, up to 300 characters each. Selecting <strong>Run inference</strong> or <strong>Auto-play</strong> in the hosted lab sends those texts to the E5 Lab server. Do not enter sensitive data. To process texts on your own CPU, <a href="${lab.url}">run the lab locally</a> with the released model or a checkpoint you saved.</p>
        <p>Both viewers reject inputs longer than <strong>64 tokens per text</strong>, including the automatic prefix and special boundary tokens. A single word can use several tokens, so even a short text may need trimming. The <a href="${model.url}">model card</a> describes truncation at <strong>512 tokens</strong>, not the viewer limit. It lists 100 languages and warns that performance may suffer for low-resource languages.</p>`,
    },
    {
      id: 'inference-steps',
      heading: 'From a question to a ranked list in six steps',
      html: `<ol>
          <li><strong>Enter texts.</strong> Supply the question and the passages to compare. Leave the prefixes out.</li>
          <li><strong>Tokenize text.</strong> The lab automatically adds <code>query:</code> to the question and <code>passage:</code> to each candidate, even outside English. The tokenizer splits each input into pieces and assigns them IDs.</li>
          <li><strong>Encode tokens.</strong> The same 12-layer encoder processes each text independently. Attention lets each token draw on the surrounding words in its own text.</li>
          <li><strong>Pool &amp; normalize.</strong> Masked mean pooling averages the final token vectors, including the prefix and boundary tokens but excluding padding. Dividing by the vector’s length gives a unit-length embedding with 384 coordinates.</li>
          <li><strong>Compare vectors.</strong> Multiply corresponding query and passage coordinates and add the 384 products. For unit vectors this dot product equals cosine similarity. A score of 0.9 does not mean a 90% chance of a correct answer.</li>
          <li><strong>Rank results.</strong> Sort from highest to lowest similarity. The first result points closest to the query in the model’s vector space. Check the text before treating it as an answer.</li>
        </ol>`,
    },
    {
      id: 'ranking-example',
      heading: 'Can a passage be relevant but still miss the question?',
      html: `<p>Try “Where is the Eiffel Tower?” with the candidates <span lang="fr">“La tour Eiffel se trouve à Paris, en France.”</span> and “The Eiffel Tower was completed in 1889.” The English passage repeats the landmark’s name, but only the French passage gives its location.</p>
        <p>Change just the question to “When was the Eiffel Tower completed?” The intended answer switches to the English passage. If the ranking stays the same, the top result fails to answer one of the questions. Compare the order, not just the scores.</p>`,
    },
  ],
  sources: [model, lab],
}
