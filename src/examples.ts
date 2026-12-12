export const examples = [
  {
    name: '加法与存储',
    code: `; 计算 5 + 3，将结果存入内存
MOV   R0, 5         ; 初始化 R0
MOV   R1, 3         ; 初始化 R1
ADD   R0, R1        ; 两数相加

STORE R0, [16]      ; 写入地址 16
HALT                ; 停止执行`,
  },
  {
    name: '内存读写与减法',
    code: `; 通过内存传递数值，再减去 7
MOV   R1, 0x20
STORE R1, [0x40]    ; 写入地址 64
LOAD  R2, [64]      ; 读入 R2
SUB   R2, 7
STORE R2, [65]
HALT`,
  },
  {
    name: '16 位溢出',
    code: `; 观察 16 位无符号数的回绕
MOV   R0, 0xFFFF
ADD   R0, 1         ; 上溢
SUB   R3, 1         ; 下溢

STORE R3, [255]     ; 写入最后一个单元
HALT`,
  },
]
