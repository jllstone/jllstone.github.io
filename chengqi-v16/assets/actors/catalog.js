window.CQCatalog = {
  "views": {
    "front": "正面",
    "diag": "前斜 45°",
    "side": "侧面",
    "back": "背面",
    "high": "俯视 45°",
    "rear": "后斜 45°"
  },
  "roles": {
    "alan": {
      "name": "阿蓝",
      "actions": {
        "idle": {
          "name": "提灯静立",
          "poses": [
            "stand",
            "blink"
          ],
          "delay": [
            2540,
            190
          ]
        },
        "walk": {
          "name": "提灯行走",
          "poses": [
            "stand",
            "stepA",
            "pass",
            "stepB"
          ],
          "delay": [
            120,
            160,
            120,
            160
          ]
        },
        "turn": {
          "name": "回身",
          "poses": [
            "stand",
            "pivot",
            "turnEnd",
            "pivot",
            "stand"
          ],
          "delay": [
            300,
            140,
            400,
            140,
            300
          ]
        },
        "nod": {
          "name": "点头",
          "poses": [
            "stand",
            "blink",
            "nod",
            "blink",
            "stand"
          ],
          "delay": [
            180,
            80,
            200,
            80,
            180
          ]
        },
        "cheer": {
          "name": "欢呼小跳",
          "poses": [
            "stand",
            "crouch",
            "jump",
            "crouch",
            "stand"
          ],
          "delay": [
            160,
            120,
            300,
            130,
            150
          ]
        },
        "hammer": {
          "name": "小锤制胎",
          "poses": [
            "hammerMid",
            "hammerUp",
            "hammerMid",
            "hammerDown",
            "hammerMid",
            "hammerUp",
            "hammerMid"
          ],
          "delay": [
            60,
            160,
            80,
            160,
            80,
            90,
            70
          ]
        },
        "hatIdle": {
          "name": "戴笠静立",
          "poses": [
            "hat",
            "hatBlink"
          ],
          "delay": [
            2580,
            160
          ]
        },
        "hatWalk": {
          "name": "戴笠行走",
          "poses": [
            "hat",
            "hatA",
            "hatPass",
            "hatB"
          ],
          "delay": [
            130,
            160,
            130,
            160
          ]
        },
        "hatOff": {
          "name": "相认摘笠",
          "poses": [
            "hat",
            "brim",
            "remove",
            "holdHat"
          ],
          "delay": [
            240,
            290,
            340,
            800
          ]
        },
        "lever": {
          "name": "伸手扶杆",
          "poses": [
            "reach",
            "pull"
          ],
          "delay": [
            360,
            940
          ]
        },
        "climb": {
          "name": "提灯登阶",
          "poses": [
            "stand",
            "pass",
            "stepA",
            "pass",
            "stepB"
          ],
          "delay": [
            100,
            90,
            190,
            130,
            210
          ]
        },
        "offer": {
          "name": "伸手献器",
          "poses": [
            "stand",
            "present",
            "offer",
            "present",
            "stand"
          ],
          "delay": [
            80,
            420,
            260,
            220,
            220
          ]
        },
        "raise": {
          "name": "举灯目送",
          "poses": [
            "stand",
            "halfLift",
            "eyeLift",
            "raise"
          ],
          "delay": [
            220,
            260,
            270,
            670
          ]
        }
      }
    },
    "master": {
      "name": "师傅",
      "actions": {
        "idle": {
          "name": "拄杖静立",
          "poses": [
            "stand",
            "blink"
          ],
          "delay": [
            2750,
            190
          ]
        },
        "walk": {
          "name": "拄杖行走",
          "poses": [
            "stand",
            "stepA",
            "pass",
            "stepB"
          ],
          "delay": [
            130,
            210,
            140,
            190
          ]
        },
        "turn": {
          "name": "回身",
          "poses": [
            "stand",
            "pivot",
            "turnEnd",
            "pivot",
            "stand"
          ],
          "delay": [
            300,
            140,
            400,
            140,
            300
          ]
        },
        "nod": {
          "name": "颔首",
          "poses": [
            "stand",
            "blink",
            "nod",
            "blink",
            "stand"
          ],
          "delay": [
            160,
            90,
            210,
            90,
            160
          ]
        },
        "ore": {
          "name": "掂矿递石",
          "poses": [
            "stand",
            "ore",
            "oreOut",
            "give",
            "stand"
          ],
          "delay": [
            100,
            190,
            300,
            180,
            130
          ]
        },
        "hammer": {
          "name": "锤揲铜胎",
          "poses": [
            "hammerMid",
            "hammerUp",
            "hammerMid",
            "hammerDown",
            "hammerMid",
            "hammerUp",
            "hammerMid"
          ],
          "delay": [
            70,
            160,
            70,
            170,
            70,
            90,
            70
          ]
        },
        "reach": {
          "name": "掐丝示范",
          "poses": [
            "stand",
            "wire",
            "showWire",
            "wire",
            "stand"
          ],
          "delay": [
            120,
            150,
            330,
            170,
            130
          ]
        },
        "wave": {
          "name": "挥手作别",
          "poses": [
            "stand",
            "waveLow",
            "waveHigh",
            "waveLow",
            "waveHigh",
            "waveLow",
            "stand"
          ],
          "delay": [
            100,
            130,
            270,
            140,
            250,
            130,
            100
          ]
        },
        "lever": {
          "name": "俯身拉杆",
          "poses": [
            "pullStart",
            "pull"
          ],
          "delay": [
            530,
            610
          ]
        },
        "climb": {
          "name": "拄杖登阶",
          "poses": [
            "stand",
            "stepA",
            "pass",
            "stepB"
          ],
          "delay": [
            170,
            240,
            160,
            240
          ]
        }
      }
    },
    "baihu": {
      "name": "孔府百户官",
      "actions": {
        "idle": {
          "name": "执笔记礼",
          "poses": [
            "stand",
            "write",
            "finish",
            "write",
            "lift",
            "stand"
          ],
          "delay": [
            570,
            370,
            420,
            280,
            580,
            430
          ]
        }
      }
    },
    "lisheng": {
      "name": "礼生",
      "actions": {
        "idle": {
          "name": "捧盘候礼",
          "poses": [
            "stand",
            "blink"
          ],
          "delay": [
            2760,
            180
          ]
        },
        "walk": {
          "name": "捧盘登阶",
          "poses": [
            "stand",
            "stepA",
            "pass",
            "stepB"
          ],
          "delay": [
            150,
            160,
            150,
            160
          ]
        },
        "nod": {
          "name": "捧盘颔首",
          "poses": [
            "stand",
            "blink",
            "nod",
            "stand"
          ],
          "delay": [
            180,
            120,
            300,
            190
          ]
        },
        "place": {
          "name": "俯身奉器",
          "poses": [
            "stand",
            "nod",
            "place",
            "nod",
            "fold"
          ],
          "delay": [
            150,
            160,
            380,
            120,
            190
          ]
        },
        "fold": {
          "name": "拱手复位",
          "poses": [
            "fold",
            "greet",
            "fold"
          ],
          "delay": [
            330,
            420,
            350
          ]
        },
        "kneel": {
          "name": "屈膝跪坐",
          "poses": [
            "fold",
            "down",
            "kneel",
            "down",
            "fold"
          ],
          "delay": [
            160,
            160,
            540,
            160,
            160
          ]
        },
        "bow": {
          "name": "伏身叩首",
          "poses": [
            "kneel",
            "bowMid",
            "bow",
            "bowMid",
            "kneel"
          ],
          "delay": [
            210,
            210,
            530,
            210,
            210
          ]
        },
        "scroll": {
          "name": "奉祝版与帛",
          "poses": [
            "silk",
            "silkStep"
          ],
          "delay": [
            240,
            310
          ]
        }
      }
    },
    "cheng": {
      "name": "承祭官",
      "actions": {
        "idle": {
          "name": "持笏肃立",
          "poses": [
            "stand",
            "blink"
          ],
          "delay": [
            2760,
            180
          ]
        },
        "nod": {
          "name": "献爵颔首",
          "poses": [
            "stand",
            "blink",
            "nod",
            "blink",
            "stand"
          ],
          "delay": [
            170,
            90,
            220,
            90,
            160
          ]
        },
        "kneel": {
          "name": "持笏下跪",
          "poses": [
            "stand",
            "nod",
            "kneel",
            "nod",
            "stand"
          ],
          "delay": [
            160,
            210,
            540,
            210,
            160
          ]
        },
        "bow": {
          "name": "伏身叩首",
          "poses": [
            "kneel",
            "bowMid",
            "bow",
            "bowMid",
            "kneel"
          ],
          "delay": [
            200,
            240,
            520,
            240,
            200
          ]
        }
      }
    },
    "dian": {
      "name": "典仪官与赞引",
      "actions": {
        "idle": {
          "name": "拱手唱赞",
          "poses": [
            "stand",
            "blink"
          ],
          "delay": [
            2860,
            160
          ]
        },
        "kneel": {
          "name": "拱手下跪",
          "poses": [
            "stand",
            "down",
            "kneel",
            "down",
            "stand"
          ],
          "delay": [
            200,
            150,
            520,
            150,
            200
          ]
        },
        "bow": {
          "name": "伏身叩首",
          "poses": [
            "kneel",
            "bowMid",
            "bow",
            "bowMid",
            "kneel"
          ],
          "delay": [
            200,
            190,
            520,
            190,
            200
          ]
        }
      }
    },
    "yue": {
      "name": "乐生",
      "actions": {
        "idle": {
          "name": "执槌候拍",
          "poses": [
            "stand",
            "prepare"
          ],
          "delay": [
            1900,
            540
          ]
        },
        "strike": {
          "name": "击钟击磬",
          "poses": [
            "stand",
            "prepare",
            "up",
            "strike",
            "prepare",
            "stand"
          ],
          "delay": [
            100,
            100,
            190,
            180,
            120,
            110
          ]
        }
      }
    },
    "wu": {
      "name": "文舞生",
      "actions": {
        "idle": {
          "name": "籥翟交胸",
          "poses": [
            "stand",
            "blink"
          ],
          "delay": [
            2450,
            180
          ]
        },
        "dance": {
          "name": "六佾舞 · 扬翟与合籥",
          "poses": [
            "stand",
            "open",
            "up",
            "cross",
            "stand"
          ],
          "delay": [
            230,
            160,
            420,
            160,
            230
          ]
        }
      }
    }
  }
};
