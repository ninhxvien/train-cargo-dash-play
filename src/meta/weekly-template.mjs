// Weekly Adventure 7-day mission template synced 1:1 with Snacky Dash reference (iOS).
// Row IDs are type + '/' + target.
export const weeklyDays = [
  [
    {"type": 13, "label": "LOGIN 1 DAY!", "target": 1, "rewards": [["Energy", 20], ["InfiniteLives", 900]]},
    {"type": 10, "label": "WIN 5 LEVELS IN A ROW!", "target": 5, "rewards": [["Energy", 50]]},
    {"type": 7, "label": "WIN 8 LEVELS!", "target": 8, "rewards": [["Energy", 20]]},
    {"type": 6, "label": "USE 1 SHOVEL!", "target": 1, "rewards": [["Energy", 50], ["Coin", 50]]},
    {"type": 0, "label": "EARN 250 COINS!", "target": 250, "rewards": [["Energy", 20]]},
  ],
  [
    {"type": 13, "label": "LOGIN 2 DAYS!", "target": 2, "rewards": [["Energy", 20], ["InfiniteLives", 900]]},
    {"type": 8, "label": "WIN 2 HARD LEVELS!", "target": 2, "rewards": [["Energy", 40]]},
    {"type": 2, "label": "USE 2 BOOSTERS!", "target": 2, "rewards": [["Energy", 50]]},
    {"type": 4, "label": "USE 1 MAGNET!", "target": 1, "rewards": [["Energy", 40]]},
    {"type": 11, "label": "MULTIPLY COINS BY ADS 1 TIME!", "target": 1, "rewards": [["Energy", 50], ["Coin", 50]]},
  ],
  [
    {"type": 13, "label": "LOGIN 3 DAYS!", "target": 3, "rewards": [["Energy", 30], ["InfiniteLives", 900]]},
    {"type": 10, "label": "WIN 8 LEVELS IN A ROW!", "target": 8, "rewards": [["Energy", 70], ["Coin", 100]]},
    {"type": 7, "label": "WIN 20 LEVELS!", "target": 20, "rewards": [["Energy", 40]]},
    {"type": 5, "label": "USE 1 BOOMERANG!", "target": 1, "rewards": [["Energy", 40]]},
    {"type": 1, "label": "SPEND 900 COINS!", "target": 900, "rewards": [["Energy", 70]]},
  ],
  [
    {"type": 13, "label": "LOGIN 4 DAYS!", "target": 4, "rewards": [["Energy", 30], ["InfiniteLives", 900]]},
    {"type": 8, "label": "WIN 6 HARD LEVELS!", "target": 6, "rewards": [["Energy", 70]]},
    {"type": 2, "label": "USE 4 BOOSTERS!", "target": 4, "rewards": [["Energy", 70]]},
    {"type": 0, "label": "EARN 1000 COINS!", "target": 1000, "rewards": [["Energy", 40]]},
    {"type": 12, "label": "MAKE A PURCHASE!", "target": 1, "rewards": [["Energy", 240], ["InfiniteLives", 7200]]},
  ],
  [
    {"type": 13, "label": "LOGIN 5 DAYS!", "target": 5, "rewards": [["Energy", 30], ["InfiniteLives", 900]]},
    {"type": 10, "label": "WIN 12 LEVELS IN A ROW!", "target": 12, "rewards": [["Energy", 90], ["Magnet", 1]]},
    {"type": 9, "label": "WIN 5 SUPER HARD LEVELS!", "target": 5, "rewards": [["Energy", 70]]},
    {"type": 14, "label": "USE 2 UNDOS!", "target": 2, "rewards": [["Energy", 70]]},
    {"type": 1, "label": "SPEND 1800 COINS!", "target": 1800, "rewards": [["Energy", 90]]},
  ],
  [
    {"type": 13, "label": "LOGIN 6 DAYS!", "target": 6, "rewards": [["Energy", 50], ["InfiniteLives", 1800]]},
    {"type": 8, "label": "WIN 12 HARD LEVELS!", "target": 12, "rewards": [["Energy", 120]]},
    {"type": 2, "label": "USE 15 BOOSTERS!", "target": 15, "rewards": [["Energy", 120], ["Undo", 1]]},
    {"type": 0, "label": "EARN 2000 COINS!", "target": 2000, "rewards": [["Energy", 80]]},
    {"type": 11, "label": "MULTIPLY COINS BY ADS 3 TIMES!", "target": 3, "rewards": [["Energy", 80], ["Coin", 100]]},
  ],
  [
    {"type": 13, "label": "LOGIN 7 DAYS!", "target": 7, "rewards": [["Energy", 50], ["InfiniteLives", 1800]]},
    {"type": 10, "label": "WIN 15 LEVELS IN A ROW!", "target": 15, "rewards": [["Energy", 140], ["FruitCannon", 1]]},
    {"type": 9, "label": "WIN 7 SUPER HARD LEVELS!", "target": 7, "rewards": [["Energy", 130]]},
    {"type": 7, "label": "WIN 60 LEVELS!", "target": 60, "rewards": [["Energy", 90]]},
    {"type": 1, "label": "SPEND 3000 COINS!", "target": 3000, "rewards": [["Energy", 140], ["Tunnel", 1]]},
  ],
];

export const weeklyChests = [
  {"energy": 150, "rewards": [["FruitCannon", 1], ["InfiniteLives", 900]]},
  {"energy": 500, "rewards": [["Undo", 1], ["Magnet", 1]]},
  {"energy": 1000, "rewards": [["Coin", 500], ["FruitCannon", 1], ["InfiniteLives", 1800]]},
  {"energy": 2000, "rewards": [["Coin", 1000], ["Tunnel", 1], ["FruitCannon", 1], ["InfiniteLives", 3600]]},
];
