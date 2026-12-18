from pathlib import Path
import av, numpy as np, hashlib, json

# Run from apps/frontend with Python, PyAV and NumPy after editing a sample.
samples = {}
for lang, suffix in [('en', 'eng'), ('hi', 'hin'), ('te', 'tel')]:
    file = Path(f'public/samples/hero-sample-call-{suffix}.mp3')
    with av.open(str(file)) as audio:
        frames = [frame.to_ndarray() for frame in audio.decode(audio=0)]
    signal = np.abs(np.concatenate(frames, axis=1)).max(axis=0)
    edges = np.arange(97) * len(signal) // 96
    peaks = [float(signal[a:b].max()) for a, b in zip(edges, edges[1:])]
    scale = max(0.001, *peaks)
    version = hashlib.sha256(file.read_bytes()).hexdigest()[:16]
    samples[lang] = dict(
        src=f'/samples/{file.name}?v={version}',
        peaks=[round(max(0.035, (p / scale) ** 0.75), 5) for p in peaks],
    )
Path('src/components/hero-samples.json').write_text(
    '{\n' + ',\n'.join(f'  "{lang}": {json.dumps(data)}' for lang, data in samples.items()) + '\n}' + '\n', encoding='utf8'
)
