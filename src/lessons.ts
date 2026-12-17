import trainingExamples from '../examples.json'

export type Stage = 'pretrain' | 'finetune' | 'inference'
export type Trace = {
  text: string
  language: string
  tokens: string[]
  ids: number[]
  attention: number[][][]
  hidden: number[][]
  mean: number[]
  vector: number[]
}
export type Training = {
  history: number[]
  positiveHistory: number[]
  nce: number
  kd: number | null
  loss: number
  lr: number
  temperature: number
  trainable: number
  limit: number
  gradientNorm: number
  sample: { index: number[]; weight: number; grad: number }
  probabilities: number[][]
  teacher: number[][] | null
  mining: { options: [string, string][]; scores: number[]; winner: number }[]
}
export type Run = { traces: Trace[]; scores: number[][]; training?: Training }
export type Input = { query: string; passages: string[] }

const samples = [
  {
    query: ['en', 'What causes ocean tides?'],
    passages: [
      ['fr', 'La lumière du Soleil met huit minutes à atteindre la Terre.'],
      ['en', 'Ocean tides are driven by the gravitational pull of the Moon and the Sun.'],
      ['es', 'La superficie del océano cubre el 71 % de la Tierra.'],
    ],
  },
  {
    query: ['en', 'Where is the Eiffel Tower?'],
    passages: [
      ['fr', 'La tour Eiffel se trouve à Paris, en France.'],
      ['pt', 'O Coliseu fica em Roma, na Itália.'],
      ['en', 'The Eiffel Tower was completed in 1889.'],
    ],
  },
  {
    query: ['pt', 'Como fazer café?'],
    passages: [
      ['es', 'El té verde se prepara con agua caliente.'],
      ['en', 'To brew coffee, pour hot water over ground coffee beans.'],
      ['pt', 'O café é uma das principais exportações do Brasil.'],
    ],
  },
] as const

// Keep language metadata out of inference requests. Only label exact sample texts.
const sampleLanguages = new Map<string, string>()
for (const { query, passage } of [...trainingExamples.pretrain, ...trainingExamples.finetune]) {
  for (const [lang, text] of [query, passage]) sampleLanguages.set(text, lang.toLowerCase())
}
export const examples: Input[] = samples.map(({ query, passages }) => {
  for (const [lang, text] of [query, ...passages]) sampleLanguages.set(text, lang)
  return { query: query[1], passages: passages.map((p) => p[1]) }
})
export const sampleLanguage = (text: string) => sampleLanguages.get(text)

const shared = [
  {
    id: 'tokenize',
    label: 'Tokenize text',
    title: 'Turn text into token IDs',
    description:
      'We add a role prefix for E5, then split the text into pieces called tokens. Each token has an ID that points to a learned vector in the vocabulary. Select a token to inspect it.',
    question: 'Why add a prefix?',
    detail:
      'The same network reads both sides of a search. The words “query:” and “passage:” tell it which role each text plays, even when the text is not in English. The prefix itself can take several tokens. A ▁ marks the beginning of a word after a space. The special tokens <s> and </s> mark the boundaries.',
    formula: 'token ID → row in a 250,037 × 384 lookup table',
  },
  {
    id: 'encode',
    label: 'Encode tokens',
    title: 'Let tokens read their neighbors',
    description:
      'Each of the 12 transformer layers mixes information between tokens. Pick a token and change the layer to see how its attention is distributed across the text.',
    question: 'How does attention work?',
    detail:
      'Every token produces a query, key and value inside each attention head. A query scores the keys of all visible tokens. Softmax turns these scores into weights for a mix of their values. The chart averages the 12 heads; each head actually mixes values separately. Residual connections, normalization and a feed-forward network also shape the output. Attention weights alone do not explain the final prediction.',
    formula: 'Attention(Q,K,V) = softmax(QKᵀ / √32) V',
  },
  {
    id: 'pool',
    label: 'Pool & normalize',
    title: 'Make one vector for the whole text',
    description:
      'Average the final token vectors, ignoring padding. Then divide by the length of the resulting vector. This gives every text a unit-length embedding with 384 coordinates.',
    question: 'Why normalize?',
    detail:
      'Without normalization, a large vector can get a high dot product just because it is long. Dividing by the Euclidean (L2) length makes comparisons depend on direction instead. Pooling includes the role prefix and both boundary tokens. The same operation happens independently for every coordinate.',
    formula: 'm = Σ token vectors / valid tokens    ·    e = m / ‖m‖₂',
  },
] as const

export function lessons(stage: Stage) {
  const fine = stage === 'finetune'
  if (stage === 'inference')
    return [
      {
        id: 'input',
        label: 'Enter texts',
        title: 'Try a question in a supported language',
        description:
          'Enter a query and one to four passages. The selected model ranks them without changing its weights. The original model covers 100 languages, but quality varies, especially for low-resource languages.',
        question: 'What is inference?',
        detail:
          'Training changes the model. Inference uses the weights as they are. For retrieval, E5 embeds the question and each candidate independently. A search engine can store passage vectors ahead of time, so only a new query needs to go through the encoder at search time. The model retrieves text; it does not write an answer.',
        formula: '1 query + N passages → N cosine similarities',
      },
      ...shared,
      {
        id: 'dot',
        label: 'Compare vectors',
        title: 'Measure the angle between vectors',
        description:
          'Multiply corresponding coordinates, then add all 384 products. Because both vectors have unit length, this dot product is their cosine similarity. Try another passage to compare.',
        question: 'Is this a probability?',
        detail:
          'No. A cosine is between −1 and 1, not a confidence or percentage. E5 scores often cluster quite high because training uses a low temperature. Relative ordering is usually more useful than an absolute threshold. One coordinate rarely has an interpretable meaning on its own.',
        formula: 'cos(q, p) = q · p = Σ qᵢ pᵢ   for unit vectors',
      },
      {
        id: 'rank',
        label: 'Rank results',
        title: 'Retrieve the closest passage',
        description:
          'Sort the passages by cosine similarity, highest first. Does the best match actually answer the query? Try changing a word or translating a passage and compare the ranking.',
        question: 'Can the model be wrong?',
        detail:
          'Yes. An embedding compresses a text into 384 numbers. Topical similarity is easier to capture than a subtle distinction like “before” versus “after.” A second model called a cross-encoder can read both texts together to rerank a short list, at a higher computational cost.',
        formula: 'best passage = argmaxₚ cos(query, p)',
      },
    ] as const
  return [
    {
      id: 'overview',
      label: 'Overview',
      title: 'One encoder, two texts',
      description: fine
        ? 'In stage two, E5 learns from labeled examples. The same encoder turns a query and its correct passage into vectors. Hard negatives and a teacher model help refine what counts as a match.'
        : 'Multilingual E5 Small turns each text into a vector of 384 numbers. Training pulls matching query and passage vectors closer together and pushes unrelated ones apart, even across languages.',
      question: fine ? 'What changed in stage two?' : 'Why share an encoder?',
      detail: fine
        ? 'The report continues from the pre-trained weights, with about 1.6 million labeled pairs. Other passages in the batch still serve as negatives. Mined hard negatives and a cross-encoder teacher give extra supervision. Here you can try the method on a fresh copy of the released checkpoint, not an unpublished intermediate model.'
        : 'With one set of weights, both sides learn to use a common coordinate system. A question in English can point in a similar direction to an answer in Spanish. The two texts never attend to one another. Their first interaction is the comparison of the finished vectors. Both branches send gradients to the same weights. Each colored cell shows one coordinate; darker means a larger signed value. This lab uses four example pairs and the released E5-small weights to demonstrate the training objective.',
      formula: 'query → E5(θ) → q      passage → E5(θ) → p',
    },
    {
      id: 'batch',
      label: fine ? 'Mine negatives' : 'Build a batch',
      title: fine ? 'Find a convincing wrong answer' : 'Turn other pairs into negatives',
      description: fine
        ? 'For each query, E5 picks the more similar of two known wrong passages. This hard negative joins the other passages in the batch. Select a query to inspect its candidates.'
        : 'Select a query. Its paired passage is the positive. The other three passages become in-batch negatives: convenient examples of what the query should not retrieve.',
      question: fine ? 'Why pick a hard negative?' : 'Where do the pairs come from?',
      detail: fine
        ? 'A very different passage is easy to reject. A wrong answer on the same topic teaches finer distinctions. In this lab, we mine once with the starting checkpoint and keep the result fixed for all updates. The paper describes mining but does not require this tiny two-candidate pool.'
        : 'The report samples roughly one billion weakly supervised pairs: for example a title and its article, a comment and its reply, or translations. These links are useful but noisy. Our four hand-written examples illustrate that signal. Real in-batch negatives can sometimes be valid answers, too.',
      formula: fine
        ? 'hard negative = highest-scoring distractor'
        : 'N paired texts → 1 positive + (N − 1) negatives per query',
    },
    ...shared,
    {
      id: 'matrix',
      label: 'Compare vectors',
      title: 'Score every query against the batch',
      description:
        'Each cell is a cosine similarity. The outlined diagonal marks the intended matches, not necessarily the highest scores. Select a cell to read the two texts behind it.',
      question: 'How is similarity computed?',
      detail:
        'Take one query vector and one passage vector. Multiply corresponding coordinates and sum the 384 products. For unit vectors this equals cosine similarity. High-scoring off-diagonal pairs compete with the positive. A cosine is not a probability.' +
        (fine ? ' H is row-specific: it contains that query’s mined hard negative.' : ''),
      formula: 'Sᵢⱼ = qᵢ · pⱼ = Σₖ qᵢₖ pⱼₖ',
    },
    {
      id: 'loss',
      label: fine ? 'Combine losses' : 'Compute loss',
      title: fine ? 'Learn from labels and a teacher' : 'Penalize confident mistakes',
      description: fine
        ? 'The label rewards the correct passage. The teacher scores each pair together, giving a second opinion. We average the label loss and the penalty for disagreeing with the teacher.'
        : 'Divide scores by the temperature, then apply softmax. This makes the passages compete for a total probability of 1. The less probability the positive gets, the larger the InfoNCE loss.',
      question: fine ? 'What is distillation?' : 'Why use temperature?',
      detail: fine
        ? 'A multilingual mMARCO cross-encoder reads each query and passage together. Its precomputed logits become a probability distribution. KL divergence measures how far E5 is from this distribution. The teacher can also be wrong. The choice of teacher and equal loss weights are for this lesson, not settings specified by the report.'
        : 'Dividing by 0.01 magnifies small cosine differences before softmax. With scores of 0.82 and 0.83, the higher score gets about 2.72 times the probability of the lower one. For each query we take the negative natural logarithm of the positive probability. The batch loss averages these values.',
      formula: fine ? 'loss = ½ InfoNCE + ½ KL(teacher ‖ E5)' : 'InfoNCE = meanᵢ [−ln softmax(Sᵢ / 0.01)ᵢ]',
    },
    {
      id: 'update',
      label: 'Update weights',
      title: 'Take a step downhill',
      description:
        'Backpropagation tells us how each weight affects the loss. Apply an update to move the last transformer layer against its gradient, then measure the loss again on the same batch.',
      question: 'What changes in this lab?',
      detail:
        'We start from the released model and freeze everything except layer 12. Each click applies plain stochastic gradient descent (SGD) with dropout off. We track one weight in the layer’s final projection, chosen for its large starting gradient. A positive gradient means increasing this weight would locally increase the loss, so SGD subtracts from it. Fitting four examples is not evidence of better retrieval on new data. Reset discards the updates; these temporary changes never affect inference.',
      formula: 'new weight = weight − learning rate × gradient',
    },
  ] as const
}
export type Lesson = ReturnType<typeof lessons>[number]
export const fmt = (n: number, digits = 4) => n.toFixed(digits)
export const pad = (n: number) => String(n).padStart(2, '0')
export const pct = (x: number) => (x < 0.0005 ? '<0.05%' : (x * 100).toFixed(1) + '%')
