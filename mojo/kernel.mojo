from std.math import sqrt

@export
def score(rows: Pointer[Float32, MutAnyOrigin], query: Pointer[Float32, MutAnyOrigin], result: Pointer[Float32, MutAnyOrigin], n: Int, d: Int, mode: Int) abi("C"):
    for i in range(n):
        var acc = SIMD[DType.float32, 4](0)
        var aa = acc
        var bb = acc
        var j = 0
        while j + 4 <= d:
            var a = rows.unsafe_load[width=4](i*d+j)
            var b = query.unsafe_load[width=4](j)
            if mode == 2:
                acc += (a-b)*(a-b)
            elif mode == 3:
                acc += abs(a-b)
            else:
                acc += a*b
                if mode == 0:
                    aa += a*a
                    bb += b*b
            j += 4
        var s = acc.reduce_add()
        var x = aa.reduce_add()
        var y = bb.reduce_add()
        while j < d:
            var a = rows[unsafe_offset=i*d+j]
            var b = query[unsafe_offset=j]
            if mode == 2:
                s += (a-b)*(a-b)
            elif mode == 3:
                s += abs(a-b)
            else:
                s += a*b
                x += a*a
                y += b*b
            j += 1
        if mode == 0:
            var denom = sqrt(x)*sqrt(y)
            s = s / denom if denom > 0 else Float32(0)
        elif mode == 2:
            s = sqrt(s)
        result[unsafe_offset=i] = s

@export
def normalize(data: Pointer[Float32, MutAnyOrigin], d: Int) abi("C"):
    var sq = Float32(0)
    for j in range(d):
        sq += data[unsafe_offset=j]*data[unsafe_offset=j]
    if sq > 0:
        for j in range(d):
            data[unsafe_offset=j] /= sqrt(sq)
