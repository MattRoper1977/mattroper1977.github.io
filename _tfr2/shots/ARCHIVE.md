# Titan Forge review screenshots

[Browse the original folder](https://github.com/MattRoper1977/mattroper1977.github.io/tree/a4a49b50b7330ecda670cfb746f0429373695500/_tfr2/shots) at revision `a4a49b50b7330ecda670cfb746f0429373695500`.

[The inventory](archive.tsv) records 61 PNG files totalling 54,218,782 bytes. Each row gives its original repository path, byte count and Git blob ID. These are outputs from historical game tests. The current checkout retains the test scripts, QR fixtures, measurements and results. The playable game and its artwork are separate.

## Recover a copy

From the repository root with that revision available, write a ZIP outside your working tree. Choose a fresh output filename if one already exists.

```sh
git archive --format=zip --output=../tfr2-evidence.zip a4a49b50b7330ecda670cfb746f0429373695500 -- _tfr2/shots
```

The ZIP contains the entire original folder, including any supporting files. Extract it into an empty directory. To verify an image, run `git hash-object --no-filters` followed by its extracted path and compare the result with the last column of the inventory. Copy back only the images you need.
