alter table bimasa_private.player_profiles
  drop constraint player_profiles_avatar_check,
  add constraint player_profiles_avatar_check check (avatar in (
    'fox', 'panda', 'owl', 'cat', 'bear', 'rabbit',
    'dog', 'raccoon', 'koala', 'sloth', 'otter', 'tiger', 'lion', 'zebra', 'giraffe', 'elephant',
    'hippo', 'cow', 'pig', 'sheep', 'goat', 'deer', 'hedgehog', 'squirrel',
    'penguin', 'duck', 'chick', 'parrot', 'flamingo', 'eagle', 'toucan', 'peacock',
    'frog', 'turtle', 'octopus', 'whale', 'shark', 'seahorse', 'jellyfish', 'crab',
    'dragon', 'unicorn', 'ghost', 'yeti', 'mushroom', 'slime', 'cyclops', 'bat',
    'apple', 'avocado', 'strawberry', 'orange', 'lemon', 'peach', 'donut', 'cupcake',
    'robot', 'antenna', 'rover', 'astronaut', 'alien', 'moon', 'planet', 'star'
  ));
