# BHA — Beyond Hierarchical Alignment

Project page for *Beyond Hierarchical Alignment: Distilling Teacher Diversity for Brain Visual Decoding*.

- **Site:** https://ncclab-sustech.github.io/BHA-project-page/
- **Paper:** https://arxiv.org/abs/2611.36444
- **Technical report:** https://ncclab-sustech.github.io/BHA-project-page/report.html
- **Demo:** https://huggingface.co/spaces/LidongYang/BHA

BHA decodes the picture a person is looking at from a brain recording. One brain model learns from
four vision models at once; the same recipe reads EEG, MEG, fMRI and multi-unit activity (MUA) from
inside the cortex.

This repository holds only the static website (HTML, CSS, JavaScript, figures and videos). Code:
[ncclab-sustech/BHA](https://github.com/ncclab-sustech/BHA); models: [LidongYang/BHA](https://huggingface.co/LidongYang/BHA).

```bibtex
@misc{li2026bha,
  title         = {Beyond Hierarchical Alignment: Distilling Teacher Diversity for Brain Visual Decoding},
  author        = {Dongyang Li and Peng Jiang and Jiayu Zuo and Chen Wei and Mei Wang and Liyuan Wang and Xiaoxuan Jia and Quanying Liu},
  year          = {2026},
  eprint        = {2611.36444},
  archivePrefix = {arXiv},
  primaryClass  = {cs.CV},
  url           = {https://arxiv.org/abs/2611.36444}
}
```

## License

The code of the page (HTML, CSS, JavaScript) is released under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE).
The paper, figures, videos and logo are © 2026 The BHA authors; please cite the paper when you reuse them.
Third-party material shown on the page, such as stimulus images and recordings from THINGS-EEG2, THINGS-MEG,
NSD, TVSD and other data sets, keeps its own terms.
