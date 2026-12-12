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
  {
    name: '条件判断',
    code: `; 等于 7 时 R1 取 1，否则取 0。试着修改第一条指令。
MOV   R0, 7
CMP   R0, 7         ; 相等时 ZF 为 1
JZ    equal
MOV   R1, 0
JMP   done          ; 跳过相等分支
equal: MOV R1, 1
done:  HALT`,
  },
  {
    name: '循环累加 1 至 10',
    code: `; R0 保存总和，R1 从 1 递增到 11 时退出
MOV   R0, 0
MOV   R1, 1
loop:
ADD   R0, R1        ; 累加当前项
ADD   R1, 1         ; 准备下一项
CMP   R1, 11
JNZ   loop          ; 不相等就回到 loop
HALT`,
  },
  {
    name: '溢出与标志',
    code: `; 单步比较有符号溢出、无符号进位和借位
MOV   R0, 0x7FFF
INC   R0            ; 32767 + 1，观察 SF 和 OF
MOV   R1, 0xFFFF
INC   R1            ; 65535 + 1，观察 ZF 和 CF
DEC   R1            ; 0 - 1 发生借位
HALT`,
  },
]
