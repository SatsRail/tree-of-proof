# Hashing

## Base primitive

Single **SHA-256**. This is RFC 6962's hash and the one the appendix's
Merkle/consistency machinery tracks. Provided by `@noble/hashes`, which runs
identically in Node and the browser.

## Two disciplines, kept apart

`packages/core/src/hash.ts` exposes two hashing paths that must never be confused:

### 1. Protocol hashing — `H(tag, ...parts)`

Domain-separated and length-prefixed (appendix §2). Every signed or committed
protocol digest goes through this:

```
H(tag, p1, p2, …) = SHA256( utf8(tag) || uvarint(|p1|)||p1 || uvarint(|p2|)||p2 || … )
```

- The `tag` is a domain-separation string (see [domain-separation.md](domain-separation.md)).
- Every part is length-prefixed with a canonical varint, so the concatenation is
  unambiguous — `H(t, "a", "bc")` ≠ `H(t, "ab", "c")`.

### 2. RFC 6962 Merkle node hashing — `hashLeaf` / `hashNode`

These follow Certificate Transparency **byte-for-byte** so the tree can be
cross-checked against RFC 6962 known-answer vectors:

```
hashLeaf(entry)      = SHA256(0x00 || entry)
hashNode(left,right) = SHA256(0x01 || left || right)     (left,right are 32-byte digests)
EMPTY_TREE_HASH      = SHA256("")
```

No domain tag and no length prefix here — the fixed-width child digests make node
hashing unambiguous on their own, and deviating would break RFC 6962 cross-checks.

## Merkle tree shape (RFC 6962)

```
MTH({})   = SHA256("")
MTH({d0}) = hashLeaf(d0)
MTH(D[n]) with n>1:
    k = largest power of two STRICTLY less than n
    MTH = hashNode( MTH(D[0:k]), MTH(D[k:n]) )
```

### Odd-leaf rule

We use **RFC 6962's rule**: a lone right-hand subtree is promoted unchanged (it is
not duplicated). We explicitly do **not** use Bitcoin's duplicate-last-hash rule,
which admits the CVE-2012-2459 second-preimage ambiguity (two distinct trees with
the same root). This is asserted by the `merkle.test.ts` structural vectors.
