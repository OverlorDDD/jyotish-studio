#!/usr/bin/env bash
# open: check out the news-data branch (created empty the first time); save: commit and push it.
set -euo pipefail
dir="${RUNNER_TEMP:?}/news-data"
if [[ "$1" == open ]];then
 if git fetch --quiet --depth=1 origin news-data 2>/dev/null;then
  git worktree add --quiet -B news-data "$dir" FETCH_HEAD
 else
  git worktree add --quiet --detach "$dir" HEAD
  git -C "$dir" checkout --quiet --orphan news-data
  git -C "$dir" rm -rf --quiet --ignore-unmatch .
 fi
elif [[ "$1" == save ]];then
 [[ -d "$dir" ]] || exit 0
 git -C "$dir" add -A
 if git -C "$dir" diff --cached --quiet;then echo 'Nothing new to save.';exit 0;fi
 git -C "$dir" -c user.name='galaxiora-news' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' commit --quiet -m "$2"
 git -C "$dir" push --quiet origin HEAD:refs/heads/news-data
else
 echo 'Usage: data-branch.sh open|save [message]' >&2;exit 2
fi
