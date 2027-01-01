---
name: experiment-math
description: A/B 实验样本量和天数的算法，任意基线转化率都适用。上游 ab-testing 的速查表查不到时用。
---

# 样本量

每组人数（双侧检验，α=0.05，功效 0.8），p1 为现在的转化率，p2 为想检出的转化率：

```python
from math import sqrt, ceil
def per_group(p1, p2, za=1.96, zb=0.8416):
    p = (p1 + p2) / 2
    return ceil((za * sqrt(2 * p * (1 - p)) + zb * sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2 / (p2 - p1) ** 2)
```

- 天数 = 两组总人数 ÷ 每天进到这一步的人数（按实验实际放量算），向上取整到整周。
- 超过 8 周跑不完：放大最小可检出差异、换更靠前的指标，或者不做实验直接改并观察。
- 交付时写出 p1、p2、每组人数、每天进入人数和天数。
